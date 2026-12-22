import Foundation
import Capacitor
import UIKit
import CryptoKit
import Network
import UniformTypeIdentifiers
import zlib

/// Media packs in native storage (#1486): the iOS side of `src/platform/native-media.ts`, the twin of the Android
/// `MediaPacksPlugin.java` and the desktop's `src-tauri/src/media_packs.rs`.
///
/// iOS itself downloads the packs (a background URLSession, `MediaTransfers`), in chunks that land in `.partial`, so
/// the transfer carries on while the app is suspended, and after iOS ends it (#1621). Up to three packs at once are
/// put together from their chunks on threads here; a chunk already in is never fetched again. Each is checked against
/// its SHA-256, unpacked, and only then recorded as installed, so a pack is all there or not listed. A failed pack is
/// tried again after 2, 4 and 8 seconds, each try resuming where the last stopped. `cancel` stops every download at
/// once and keeps the chunks that arrived; `install({ wifiOnly: true })` stops by itself when the connection turns
/// expensive (mobile data or a hotspot; Low Data Mode on Wi-Fi is still Wi-Fi), failing the rest with "metered" (in
/// the background nothing fails: iOS holds the transfer until there is Wi-Fi again). The page gets `progress` and
/// `finished` events and never handles the bytes.
///
/// The files go under Application Support/media, kept out of iCloud backups, and the page reads them through
/// Capacitor's own `/_capacitor_file_/` route on the game's origin (`capacitor://localhost`), which WebGL needs.
///
/// Registered by `AppViewController.capacitorDidLoad()` in CapacitorView.swift.
@objc(MediaPacksPlugin)
public class MediaPacksPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MediaPacksPlugin"
    public let jsName = "MediaPacks"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "state", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "install", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]

    static let parallel = 3
    /// Tries after the first, after 2, 4 and 8 seconds.
    static let retries = 3
    static let cancelled = "cancelled"
    static let meteredError = "metered"
    static let checksumMismatch = "checksum mismatch"
    static let sizeMismatch = "size mismatch"
    static let notInFile = "not in the file"

    /// An error another try can't mend: the release's file is not the one the page named (a bad upload, or a manifest
    /// out of step with the release), so trying again would only download the whole pack again.
    static func isFinal(_ message: String) -> Bool {
        message.hasPrefix(checksumMismatch) || message.hasPrefix(sizeMismatch) || message.hasPrefix(notInFile)
    }
    /// The only place packs come from: the content repo's releases (`assets/manifest.json` `repo`).
    static let releases = "https://github.com/quincarter/marvel-champions-content/releases/download/"
    static let installedFile = "installed.json"
    /// A partial download no install asked for in this long is a version that went away; a younger one is a pack the
    /// player stopped and will ask for again, so it stays to resume. The other shells use the same rule.
    static let stalePartial: TimeInterval = 7 * 24 * 60 * 60

    /// How long no byte may arrive, with the app in front, before a try counts as failed.
    static let stall: TimeInterval = 30
    /// The same once a pack has failed that way, connected or not (`shortStall`), and nothing has arrived since.
    static let secondStall: TimeInterval = 15
    /// The same with no connection, once a pack has failed that way and nothing has arrived since: the rest must not each
    /// take as long.
    static let shortStall: TimeInterval = 5
    /// Tries for one pack, those that brought something in included.
    static let mostTries = 20
    static let offline = "no connection"
    /// A download begun in an earlier try had the wrong checksum: it was dropped, and the next try starts over.
    static let damaged = "damaged partial download"
    static let timedOut = "the connection timed out"
    /// How long after the app comes up the page has to ask for what an earlier launch left transferring.
    static let leftoverTime: TimeInterval = 60

    /// Guards `running`, `cancelRequested`, `wifiOnly`, `workersLeft`, `inFront`, `frontSince`, `networkRun` and `gaveUpAt`.
    private let flags = NSLock()
    private var running = false
    /// What runs is a check: it downloads nothing.
    private var checking = false
    private var cancelRequested = false
    private var wifiOnly = false
    /// The all-media file the player last chose (`pick`). Kept here, so the page never names a file to read.
    private var picked: URL?
    /// The run under way reads its packs from this file, not the network.
    private var source: URL?
    /// The `pick` call waiting for the player's choice. Main thread only.
    private var pickCall: CAPPluginCall?
    private var workersLeft = 0
    /// Asks iOS for time to put together what has arrived while the player is in another app. The transfers need none.
    private var backgroundTask: UIBackgroundTaskIdentifier = .invalid
    /// The app is on screen. A transfer asked for in the background runs only when iOS sees fit, so none is started there.
    private var inFront = true
    private var frontSince = Date()
    /// An install from the network ran in this launch, or what an earlier launch left was stopped: no leftovers any more.
    private var networkRun = false
    /// When a pack last failed for good because nothing arrived.
    private var gaveUpAt: Date?
    private let transfers = MediaTransfers.shared

    /// Guards installed.json and `claimed`.
    private let store = NSLock()
    /// The files packs still unpacking will write (absolute paths, counted: two packs may write one file). A pack joins
    /// installed.json only once unpacked, so a pack update removing its old version's files keeps these too.
    private var claimed: [String: Int] = [:]

    private let monitor = NWPathMonitor()
    private let monitorQueue = DispatchQueue(label: "media-packs.network")

    override public func load() {
        monitor.pathUpdateHandler = { [weak self] _ in
            self?.networkChanged()
        }
        monitor.start(queue: monitorQueue)
        let center = NotificationCenter.default
        center.addObserver(
            self, selector: #selector(becameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(
            self, selector: #selector(enteredBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
        DispatchQueue.main.async {
            if UIApplication.shared.applicationState == .background {
                self.setInFront(false)
            }
            self.watchLeftovers()
            // iOS woke the app because its transfers ended: the workers go on with what arrived.
            self.transfers.onWake = { [weak self] in
                guard let self = self, self.isRunning() else { return }
                self.beginBackgroundTime()
            }
        }
    }

    @objc private func becameActive() {
        setInFront(true)
        // The time asked for last may have run out in the background: ask again, ready for the next time.
        if isRunning() {
            beginBackgroundTime()
        }
        // Nothing stops for mobile data in the background, so a Wi-Fi-only install looks again now.
        networkChanged()
        watchLeftovers()
    }

    @objc private func enteredBackground() {
        setInFront(false)
    }

    /// Transfers an earlier launch left are the page's to take over (its catch-up, soon after launch). Should it not ask,
    /// they are stopped, so nothing runs on, maybe on mobile data, that no screen shows; the chunks already in stay for
    /// the next download, as long as any partial does. Never in the background: there is no page there to ask.
    private func watchLeftovers() {
        flags.lock()
        let done = networkRun
        flags.unlock()
        if done { return }
        DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + MediaPacksPlugin.leftoverTime) { [weak self] in
            self?.stopLeftovers()
        }
    }

    private func stopLeftovers() {
        flags.lock()
        // Back in front, `becameActive` starts the wait again. One started before the app was last away can end just as it
        // comes back: the page has its full time from then.
        let waited = Date().timeIntervalSince(frontSince) >= MediaPacksPlugin.leftoverTime - 1
        if networkRun || !inFront {
            flags.unlock()
            return
        }
        if running || !waited {
            // Also while adding from a file, a check or a removal: look again after it.
            flags.unlock()
            watchLeftovers()
            return
        }
        networkRun = true
        flags.unlock()
        transfers.cancelUnclaimed()
        if let root = try? self.root() {
            MediaPacksPlugin.prunePartials(
                MediaPacksPlugin.partialDir(root), wanted: [], now: Date(), maxAge: MediaPacksPlugin.stalePartial)
        }
    }

    private func setInFront(_ value: Bool) {
        flags.lock()
        if value && !inFront {
            frontSince = Date()
        }
        inFront = value
        flags.unlock()
    }

    /// Since when the app has been in front, or nil in the background.
    private func inFrontSince() -> Date? {
        flags.lock()
        defer { flags.unlock() }
        return inFront ? frontSince : nil
    }

    deinit {
        monitor.cancel()
    }

    // MARK: - Plugin methods

    @objc func state(_ call: CAPPluginCall) {
        // Off the plugin queue: it may wait on the lock an install holds while it records a pack.
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                let root = try self.root()
                self.store.lock()
                let installed = MediaPacksPlugin.readInstalled(root.path)
                self.store.unlock()
                let values = try? root.resourceValues(
                    forKeys: [.volumeAvailableCapacityForImportantUsageKey, .volumeAvailableCapacityKey])
                // Unknown is null, never 0: the page reads 0 as a full disk and would refuse every download.
                let bytes: Int? = values?.volumeAvailableCapacityForImportantUsage.map { Int($0) }
                    ?? values?.volumeAvailableCapacity
                let free: Any = bytes.map { $0 as Any } ?? NSNull()
                call.resolve([
                    "root": root.path,
                    "installed": installed,
                    "running": self.isRunning(),
                    "checking": self.isChecking(),
                    "freeBytes": free,
                    "metered": self.metered(),
                    "partials": MediaPacksPlugin.partialBytes(MediaPacksPlugin.partialDir(root)),
                    "resumes": true
                ])
            } catch {
                call.reject(MediaPacksPlugin.message(error))
            }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        flags.lock()
        cancelRequested = true
        flags.unlock()
        transfers.cancel { _ in true }
        // Those an earlier launch left, which this one has not taken over yet, too.
        transfers.cancelUnclaimed()
        call.resolve()
    }

    @objc func install(_ call: CAPPluginCall) {
        flags.lock()
        if running {
            flags.unlock()
            call.reject("already installing")
            return
        }
        let fromFile = call.getBool("fromFile") ?? false
        if fromFile && picked == nil {
            flags.unlock()
            call.reject("no file chosen")
            return
        }
        running = true
        cancelRequested = false
        wifiOnly = call.getBool("wifiOnly") ?? false
        source = fromFile ? picked : nil
        gaveUpAt = nil
        flags.unlock()

        let fail: (String) -> Void = { message in
            self.setRunning(false)
            call.reject(message)
        }
        let raw = (call.options?["packs"] as? [[String: Any]]) ?? []
        // Every pack is checked before any starts.
        var packs: [Pack] = []
        for object in raw {
            let pack = Pack(object)
            if !MediaPacksPlugin.fromReleases(pack.url) {
                fail("not a media release: \(pack.url)")
                return
            }
            if !MediaPacksPlugin.validSha256(pack.sha256) {
                fail("bad checksum for \(pack.name): \(pack.sha256)")
                return
            }
            packs.append(pack)
        }
        let root: URL
        do {
            root = try self.root()
        } catch {
            fail(MediaPacksPlugin.message(error))
            return
        }
        store.lock()
        let installed = MediaPacksPlugin.readInstalled(root.path)
        store.unlock()
        let todo = packs.filter { pack in
            !installed.contains { record in
                (record["name"] as? String) == pack.name
                    && ((record["sha256"] as? String) ?? "").lowercased() == pack.sha256.lowercased()
            }
        }
        for pack in todo {
            emit(pack, "queued", 0, nil)
        }
        // Partial downloads of versions no longer asked for would stay forever; a pack the player stopped and left out
        // of this install is kept, to resume.
        let wanted = Set(todo.map { $0.sha256.lowercased() })
        MediaPacksPlugin.prunePartials(
            MediaPacksPlugin.partialDir(root),
            wanted: wanted,
            now: Date(),
            maxAge: MediaPacksPlugin.stalePartial
        )

        let work = WorkQueue(todo)
        flags.lock()
        if !fromFile { networkRun = true }
        workersLeft = MediaPacksPlugin.parallel
        flags.unlock()
        beginBackgroundTime()
        let first = Thread { [self] in
            if !fromFile {
                self.askForAll(root, todo)
            }
            for index in 0..<MediaPacksPlugin.parallel {
                let thread = Thread { [self] in
                    self.runWorker(root, work)
                    self.workerDone()
                }
                thread.name = "media-pack-\(index)"
                thread.qualityOfService = .utility
                thread.start()
            }
        }
        first.name = "media-packs"
        first.qualityOfService = .utility
        first.start()
        call.resolve()
    }

    @objc func remove(_ call: CAPPluginCall) {
        // Held for the removal, so no install starts and places files this removal then deletes.
        flags.lock()
        if running {
            flags.unlock()
            call.reject("installing")
            return
        }
        running = true
        flags.unlock()
        let name = call.getString("name") ?? ""
        // Off the plugin queue: thousands of files to delete would hold every other plugin's calls.
        DispatchQueue.global(qos: .utility).async {
            // Running is cleared before the answer, so the page's next removal (a part of several packs) is not refused.
            do {
                try self.removePack(name)
                self.setRunning(false)
                call.resolve()
            } catch {
                self.setRunning(false)
                call.reject(MediaPacksPlugin.message(error))
            }
        }
    }

    /// Settings > Downloaded media > Repair (#1621): reads every file of the installed packs among `packs` and answers the
    /// names of those with a file missing or changed. Their record loses its checksum, so they count as due: the page's
    /// next install (or the next launch's catch-up) downloads them again, and until then the game keeps what still works.
    @objc func check(_ call: CAPPluginCall) {
        // Held for the check, so no install or removal changes the files while they are read.
        flags.lock()
        if running {
            flags.unlock()
            call.reject("installing")
            return
        }
        running = true
        checking = true
        flags.unlock()
        let packs = (call.options?["packs"] as? [[String: Any]]) ?? []
        DispatchQueue.global(qos: .utility).async {
            // Running is cleared before the answer, so the page's download of what is damaged is not refused.
            do {
                let damaged = try self.checkPacks(packs)
                self.setRunning(false)
                call.resolve(["damaged": damaged])
            } catch {
                self.setRunning(false)
                call.reject(MediaPacksPlugin.message(error))
            }
            // For a page that reloaded meanwhile: it read "running" and waits to hear the end.
            self.send("finished", [:])
        }
    }

    private func checkPacks(_ packs: [[String: Any]]) throws -> [String] {
        let root = try self.root().path
        store.lock()
        let installed = MediaPacksPlugin.readInstalled(root)
        store.unlock()
        var damaged: [String] = []
        for want in packs {
            guard let name = want["name"] as? String, let sha = want["sha256"] as? String else { continue }
            // A pack at another version is due for a download already.
            guard let have = installed.first(where: { record in
                (record["name"] as? String) == name
                    && ((record["sha256"] as? String) ?? "").lowercased() == sha.lowercased()
            }) else { continue }
            if !MediaPacksPlugin.isSound(root, have, contents: want["contents"] as? String) {
                damaged.append(name)
            }
        }
        if damaged.isEmpty { return damaged }
        store.lock()
        defer { store.unlock() }
        let list = MediaPacksPlugin.readInstalled(root).map { record -> [String: Any] in
            guard let name = record["name"] as? String, damaged.contains(name) else { return record }
            var due = record
            due["sha256"] = ""
            return due
        }
        try MediaPacksPlugin.writeInstalled(root, list)
        return damaged
    }

    /// Whether every file of `pack` is on disk and, where the page knows what they add up to, whole: a SHA-256 over
    /// `<name>\n<size>\n<crc32>\n` for each file in the zip's order, as `scripts/lib/assets.mjs` `contentsOf` writes it.
    static func isSound(_ root: String, _ pack: [String: Any], contents: String?) -> Bool {
        guard let dir = pack["dir"] as? String, let dirPath = try? safeChild(root, dir) else { return false }
        var digest = SHA256()
        for name in (pack["files"] as? [String]) ?? [] {
            guard let path = try? safeChild(dirPath, name) else { return false }
            guard let handle = try? FileHandle(forReadingFrom: URL(fileURLWithPath: path)) else { return false }
            defer { try? handle.close() }
            if contents == nil { continue }
            var crc: uLong = crc32(0, nil, 0)
            var size = 0
            var ended = false
            while !ended {
                // A pool per chunk: a gigabyte of autoreleased reads would otherwise pile up until the check ends.
                let read: Bool = autoreleasepool {
                    guard let chunk = try? handle.read(upToCount: 1 << 18), !chunk.isEmpty else { return false }
                    chunk.withUnsafeBytes { bytes in
                        crc = crc32(crc, bytes.bindMemory(to: Bytef.self).baseAddress, uInt(chunk.count))
                    }
                    size += chunk.count
                    return true
                }
                // The end, or a read that failed: what is missing then shows in the digest.
                ended = !read
            }
            let hex = String(UInt32(truncatingIfNeeded: crc), radix: 16)
            let padded = String(repeating: "0", count: 8 - hex.count) + hex
            digest.update(data: Data("\(name)\n\(size)\n\(padded)\n".utf8))
        }
        guard let contents = contents else { return true }
        return digest.finalize().map { String(format: "%02x", $0) }.joined() == contents.lowercased()
    }

    // MARK: - Running state

    private func isRunning() -> Bool {
        flags.lock()
        defer { flags.unlock() }
        return running
    }

    private func isChecking() -> Bool {
        flags.lock()
        defer { flags.unlock() }
        return checking
    }

    private func setRunning(_ value: Bool) {
        flags.lock()
        running = value
        checking = false
        flags.unlock()
    }

    private func workerDone() {
        flags.lock()
        workersLeft -= 1
        let last = workersLeft == 0
        if last {
            running = false
        }
        flags.unlock()
        if last {
            send("finished", [:])
            endBackgroundTime()
        }
    }

    /// Keeps the workers going for the time iOS grants an app that leaves the screen. When it runs out they are suspended
    /// with the app, wherever they are, and go on when it runs again; the transfers carry on without them. If iOS ends the
    /// app instead, a pack half unpacked was never recorded, and the next install unpacks it again.
    private func beginBackgroundTime() {
        DispatchQueue.main.async {
            guard self.backgroundTask == .invalid else { return }
            self.backgroundTask = UIApplication.shared.beginBackgroundTask(withName: "media-packs") { [weak self] in
                // Already on main: iOS wants the task ended before this handler returns, not on a later turn.
                guard let self = self, self.backgroundTask != .invalid else { return }
                UIApplication.shared.endBackgroundTask(self.backgroundTask)
                self.backgroundTask = .invalid
            }
        }
    }

    private func endBackgroundTime() {
        DispatchQueue.main.async {
            guard self.backgroundTask != .invalid else { return }
            UIApplication.shared.endBackgroundTask(self.backgroundTask)
            self.backgroundTask = .invalid
        }
    }

    /// Sends an event on the bridge's queue, where the page adds and removes its listeners: Capacitor's listener list has
    /// no lock of its own, and the downloads report from their own threads.
    private func send(_ event: String, _ data: [String: Any]) {
        let queue = (bridge as? CapacitorBridge)?.dispatchQueue ?? DispatchQueue.main
        queue.async { [weak self] in
            self?.notifyListeners(event, data: data)
        }
    }

    /// Mobile data (or a phone's hotspot): what iOS calls an expensive path. Low Data Mode on Wi-Fi is still Wi-Fi, so it
    /// does not count. No network at all is not metered: a short drop while the phone changes access points is left to
    /// the download's own retries, rather than stopping a Wi-Fi-only install.
    private func metered() -> Bool {
        let path = monitor.currentPath
        return path.status == .satisfied && path.isExpensive
    }

    /// No network at all.
    private func isOffline() -> Bool {
        monitor.currentPath.status == .unsatisfied
    }

    private func isCancelled() -> Bool {
        flags.lock()
        defer { flags.unlock() }
        return cancelRequested
    }

    /// A pack failed for good because nothing arrived, and nothing has since.
    private func hasGivenUp() -> Bool {
        flags.lock()
        let last = gaveUpAt
        flags.unlock()
        guard let at = last else { return false }
        return transfers.lastNews() < at
    }

    /// Why downloads should stop now, or nil.
    private func stopReason() -> String? {
        flags.lock()
        let cancelNow = cancelRequested
        // In the background iOS holds a Wi-Fi-only transfer until there is Wi-Fi: stopping it would end the download there.
        let onlyWifi = wifiOnly && inFront
        flags.unlock()
        if cancelNow {
            return MediaPacksPlugin.cancelled
        }
        if onlyWifi && metered() {
            return MediaPacksPlugin.meteredError
        }
        return nil
    }

    /// A Wi-Fi-only install stops as soon as the connection turns metered, not at the next chunk.
    private func networkChanged() {
        guard isRunning(), stopReason() == MediaPacksPlugin.meteredError else { return }
        transfers.cancel { _ in true }
    }

    // MARK: - Storage

    private func root() throws -> URL {
        try MediaPacksPlugin.mediaRoot()
    }

    /// Where unfinished downloads are: `<sha256>.zip`, whole up to its length, and the chunks not yet joined to it.
    static func partialDir(_ root: URL) -> URL {
        root.appendingPathComponent(".partial", isDirectory: true)
    }

    static func mediaRoot() throws -> URL {
        let support = try FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        var dir = support.appendingPathComponent("media", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        // A gigabyte of re-downloadable media has no place in the player's iCloud backup.
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? dir.setResourceValues(values)
        return dir
    }

    static func readInstalled(_ root: String) -> [[String: Any]] {
        let url = URL(fileURLWithPath: root).appendingPathComponent(installedFile)
        guard let data = try? Data(contentsOf: url),
              let list = (try? JSONSerialization.jsonObject(with: data)) as? [[String: Any]] else {
            return []
        }
        return list
    }

    /// Writes the list to a temporary file, on disk, then replaces installed.json with it in one step.
    static func writeInstalled(_ root: String, _ list: [[String: Any]]) throws {
        let data = try JSONSerialization.data(withJSONObject: list)
        let tmp = root + "/" + installedFile + ".tmp"
        try writeSynced(data, to: tmp)
        if rename(tmp, root + "/" + installedFile) != 0 {
            throw MediaError("could not write \(installedFile)")
        }
    }

    private static func writeSynced(_ data: Data, to path: String) throws {
        guard FileManager.default.createFile(atPath: path, contents: nil) else {
            throw MediaError("could not create \(path)")
        }
        let handle = try FileHandle(forWritingTo: URL(fileURLWithPath: path))
        defer { try? handle.close() }
        try handle.write(contentsOf: data)
        try handle.synchronize()
    }

    /// Every file the packs in `list` hold, as absolute paths: several packs unpack into one folder.
    static func filesOf(_ root: String, _ list: [[String: Any]]) -> Set<String> {
        var out = Set<String>()
        for pack in list {
            guard let dir = pack["dir"] as? String, let dirPath = try? safeChild(root, dir) else { continue }
            for file in (pack["files"] as? [String]) ?? [] {
                if let path = try? safeChild(dirPath, file) {
                    out.insert(path)
                }
            }
        }
        return out
    }

    /// Deletes `pack`'s files, except any in `keep`.
    static func removeFiles(_ root: String, _ pack: [String: Any], keep: Set<String>) {
        guard let dir = pack["dir"] as? String, let dirPath = try? safeChild(root, dir) else { return }
        for file in (pack["files"] as? [String]) ?? [] {
            guard let path = try? safeChild(dirPath, file), !keep.contains(path) else { continue }
            try? FileManager.default.removeItem(atPath: path)
        }
    }

    private func removePack(_ name: String) throws {
        let root = try self.root().path
        store.lock()
        defer { store.unlock() }
        var kept: [[String: Any]] = []
        var gone: [String: Any]?
        for pack in MediaPacksPlugin.readInstalled(root) {
            if (pack["name"] as? String) == name {
                gone = pack
            } else {
                kept.append(pack)
            }
        }
        try MediaPacksPlugin.writeInstalled(root, kept)
        if let gone = gone {
            MediaPacksPlugin.removeFiles(root, gone, keep: MediaPacksPlugin.filesOf(root, kept))
        }
    }

    /// Claims `paths` for a pack about to write them (see `claimed`).
    private func claim(_ paths: [String]) {
        store.lock()
        for path in paths {
            claimed[path, default: 0] += 1
        }
        store.unlock()
    }

    /// Gives back a claim; the caller holds `store`.
    private func releaseLocked(_ paths: [String]) {
        for path in paths {
            if let count = claimed[path] {
                claimed[path] = count > 1 ? count - 1 : nil
            }
        }
    }

    private func release(_ paths: [String]) {
        store.lock()
        releaseLocked(paths)
        store.unlock()
    }

    /// Records an unpacked pack in installed.json, then removes the files its old version had and this one dropped,
    /// unless another installed pack holds them or a pack still unpacking has claimed them (this pack's own files are
    /// among its claims). Gives the pack's claim back once it is recorded, or if recording fails, under the same lock
    /// the removals take, so no removal finds a file in neither place.
    /// After an unpack fails partway (a full disk, most likely): deletes the files it placed that no installed pack lists
    /// and no other pack has claimed, since nothing records them and nothing else could ever reclaim their space. Gives
    /// the claim back.
    private func dropUnrecorded(_ root: String, placed: [String], claimed paths: [String]) {
        store.lock()
        defer { store.unlock() }
        releaseLocked(paths)
        var keep = MediaPacksPlugin.filesOf(root, MediaPacksPlugin.readInstalled(root))
        keep.formUnion(self.claimed.keys)
        for path in placed where !keep.contains(path) {
            try? FileManager.default.removeItem(atPath: path)
        }
    }

    private func recordInstalled(_ root: String, _ record: [String: Any], claimed paths: [String]) throws {
        store.lock()
        defer { store.unlock() }
        defer { releaseLocked(paths) }
        let name = record["name"] as? String
        var kept: [[String: Any]] = []
        var old: [String: Any]?
        for pack in MediaPacksPlugin.readInstalled(root) {
            if (pack["name"] as? String) == name {
                old = pack
            } else {
                kept.append(pack)
            }
        }
        kept.append(record)
        try MediaPacksPlugin.writeInstalled(root, kept)
        if let old = old {
            var keep = MediaPacksPlugin.filesOf(root, kept)
            keep.formUnion(self.claimed.keys)
            MediaPacksPlugin.removeFiles(root, old, keep: keep)
        }
    }

    /// Deletes the partial downloads in `dir` that belong to no pack in `wanted` (their checksums, which the file names
    /// start with) and that nothing touched for `maxAge`.
    static func prunePartials(_ dir: URL, wanted: Set<String>, now: Date, maxAge: TimeInterval) {
        let keys: [URLResourceKey] = [.contentModificationDateKey]
        guard let files = try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: keys) else {
            return
        }
        for file in files where !wanted.contains(String(file.lastPathComponent.prefix(64))) {
            let modified = (try? file.resourceValues(forKeys: Set(keys)))?.contentModificationDate ?? now
            if now.timeIntervalSince(modified) > maxAge {
                try? FileManager.default.removeItem(at: file)
            }
        }
    }

    /// The bytes each unfinished download in `dir` has on disk, by the pack's checksum.
    static func partialBytes(_ dir: URL) -> [String: Int] {
        var out: [String: Int] = [:]
        for name in (try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? [] {
            let sha = String(name.prefix(64))
            if validSha256(sha) {
                out[sha, default: 0] += fileSize(dir.appendingPathComponent(name).path)
            }
        }
        return out
    }

    // MARK: - Rules

    /// True for a release asset of the content repo: under `releases`, as one tag and one file, with no `..`, escaped
    /// separators, query or fragment that could reach another path once the URL is resolved.
    static func fromReleases(_ url: String) -> Bool {
        guard url.hasPrefix(releases) else { return false }
        let parts = url.dropFirst(releases.count).split(separator: "/", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return false }
        for part in parts {
            if part.isEmpty || part == "." || part == ".." { return false }
            if part.contains("?") || part.contains("#") || part.contains("\\") { return false }
            // Escapes the page writes are fine; an escaped dot, slash or backslash could still reach another path.
            let lower = part.lowercased()
            if lower.contains("%2e") || lower.contains("%2f") || lower.contains("%5c") { return false }
        }
        return true
    }

    /// A SHA-256 in ASCII hex. It names the partial file, so nothing else may pass.
    static func validSha256(_ sha: String) -> Bool {
        let bytes = Array(sha.utf8)
        return bytes.count == 64 && bytes.allSatisfy { byte in
            (byte >= 48 && byte <= 57) || (byte >= 65 && byte <= 70) || (byte >= 97 && byte <= 102)
        }
    }

    /// The parts of a relative path, with no `..`, root, backslash or NUL in it, or nil.
    static func safeComponents(_ rel: String) -> [String]? {
        if rel.hasPrefix("/") || rel.contains("\\") || rel.contains("\u{0}") { return nil }
        var out: [String] = []
        for part in rel.split(separator: "/", omittingEmptySubsequences: true) {
            if part == "." { continue }
            if part == ".." { return nil }
            out.append(String(part))
        }
        return out.isEmpty ? nil : out
    }

    /// `rel` under `parent`, refusing anything that climbs out of it.
    static func safeChild(_ parent: String, _ rel: String) throws -> String {
        guard let parts = safeComponents(rel) else { throw MediaError("bad path \(rel)") }
        return parent + "/" + parts.joined(separator: "/")
    }

    /// The temporary file `out` is written to before it is renamed into place: its whole name plus the pack's, since up
    /// to three packs unpack into one folder at once (and `x.png` and `x.webp` must not share one either).
    static func tempFile(_ out: String, _ pack: String) -> String {
        let tag = String(pack.unicodeScalars.map { scalar -> Character in
            let v = scalar.value
            let ok = (v >= 48 && v <= 57) || (v >= 65 && v <= 90) || (v >= 97 && v <= 122) || v == 95 || v == 45
            return ok ? Character(scalar) : "_"
        })
        return out + "." + tag + ".mcpart"
    }

    static func message(_ error: Error) -> String {
        if let media = error as? MediaError {
            return media.message
        }
        return error.localizedDescription
    }

    // MARK: - Installing

    private func emit(_ pack: Pack, _ phase: String, _ received: Int, _ error: String?) {
        var data: [String: Any] = ["name": pack.name, "phase": phase, "received": received, "total": pack.size]
        if let error = error {
            data["error"] = error
        }
        send("progress", data)
    }

    private func runWorker(_ root: URL, _ work: WorkQueue) {
        while let pack = work.next() {
            // Whatever ends a pack ends its transfers too: none may run on after the page heard "failed".
            let sha = pack.sha256.lowercased()
            // Mobile data alone does not stop a pack here: all of it may be in already (`fetch` looks).
            if isCancelled() {
                transfers.cancel(pack: sha)
                emit(pack, "failed", 0, MediaPacksPlugin.cancelled)
                continue
            }
            let dir = MediaPacksPlugin.partialDir(root)
            var best = MediaPacksPlugin.partialBytes(dir)[sha] ?? 0
            var attempt = hasGivenUp() ? MediaPacksPlugin.retries : 0
            // A connection or a release that never gets a pack done must end some time.
            var tries = 0
            var dropped = 0
            while true {
                let began = Date()
                tries += 1
                do {
                    try installOne(root, pack)
                    break
                } catch {
                    let message = MediaPacksPlugin.message(error)
                    // A try that brought something in does not count: a patchy connection gets there in the end.
                    let got = MediaPacksPlugin.partialBytes(dir)[sha] ?? 0
                    let moved = got > best || (message == MediaPacksPlugin.timedOut && transfers.lastNews() > began)
                    if moved && tries < MediaPacksPlugin.mostTries {
                        attempt = 0
                    }
                    // Less than before when a damaged download was dropped: what comes in from here on counts again, once.
                    if message.hasPrefix(MediaPacksPlugin.damaged) {
                        dropped += 1
                    }
                    best = got
                    let stop = stopReason()
                    let stopped = message == MediaPacksPlugin.cancelled
                        || message == MediaPacksPlugin.meteredError
                        || stop != nil
                    // `fetch` waited for a connection already before it said there is none.
                    if stopped || MediaPacksPlugin.isFinal(message) || message == MediaPacksPlugin.offline || dropped > 1
                        || attempt >= MediaPacksPlugin.retries
                    {
                        if message == MediaPacksPlugin.offline || message == MediaPacksPlugin.timedOut {
                            flags.lock()
                            gaveUpAt = Date()
                            flags.unlock()
                        }
                        transfers.cancel(pack: sha)
                        emit(pack, "failed", 0, stop ?? message)
                        break
                    }
                    emit(pack, "retry", 0, message)
                    let until = Date().addingTimeInterval(TimeInterval(2 << attempt))
                    while Date() < until && stopReason() == nil {
                        Thread.sleep(forTimeInterval: 0.25)
                    }
                    if let after = stopReason() {
                        transfers.cancel(pack: sha)
                        emit(pack, "failed", 0, after)
                        break
                    }
                    attempt += 1
                }
            }
        }
    }

    private func installOne(_ root: URL, _ pack: Pack) throws {
        let fm = FileManager.default
        let sha = pack.sha256.lowercased()
        let target = try MediaPacksPlugin.safeChild(root.path, pack.dir)
        let partialDir = MediaPacksPlugin.partialDir(root)
        try fm.createDirectory(at: partialDir, withIntermediateDirectories: true)
        let part = partialDir.appendingPathComponent(sha + ".zip")
        flags.lock()
        let from = source
        flags.unlock()
        if let from = from {
            try copyFromFile(from, pack, sha: sha, to: part)
        }

        var hasher = SHA256()
        var have = 0
        if fm.fileExists(atPath: part.path) {
            if MediaPacksPlugin.fileSize(part.path) > pack.size {
                try? fm.removeItem(at: part)
            } else {
                let reader = try FileHandle(forReadingFrom: part)
                defer { try? reader.close() }
                var more = true
                while more {
                    // A pool per chunk, as in `isSound`: a pack is hundreds of megabytes.
                    more = try autoreleasepool { () -> Bool in
                        guard let chunk = try reader.read(upToCount: 1 << 16), !chunk.isEmpty else { return false }
                        hasher.update(data: chunk)
                        have += chunk.count
                        return true
                    }
                }
            }
        }

        // Whether the bytes to check include a partial an earlier run left: a mismatch then may be that file's damage (a
        // power cut mid-write), which a fresh download mends, not a bad release file.
        let early = have < pack.size && MediaChunk.missing(sha: sha, total: pack.size, have: have, wifiOnly: false)
            .contains { fm.fileExists(atPath: partialDir.appendingPathComponent($0.fileName).path) }
        let fromPartial = (have > 0 || early) && from == nil
        if have < pack.size {
            do {
                (have, hasher) = try fetch(pack, sha: sha, to: part, have: have, hasher: hasher)
            } catch {
                if MediaPacksPlugin.message(error).hasPrefix(MediaPacksPlugin.sizeMismatch) {
                    dropPartial(partialDir, sha)
                }
                throw error
            }
        }

        emit(pack, "verify", have, nil)
        let got = hasher.finalize().map { String(format: "%02x", $0) }.joined()
        if got != sha {
            dropPartial(partialDir, sha)
            let mismatch = "\(MediaPacksPlugin.checksumMismatch) (\(got))"
            // Only a mismatch over one whole fresh download is final; over a resumed partial, the next try starts over.
            throw MediaError(fromPartial ? "\(MediaPacksPlugin.damaged), starting over (\(mismatch))" : mismatch)
        }

        emit(pack, "unpack", have, nil)
        let (files, paths) = try unpack(part, root: root.path, into: target, pack: pack.name)

        let record: [String: Any] = [
            "name": pack.name,
            "sha256": sha,
            "dir": pack.dir,
            "bytes": pack.size,
            "files": files
        ]
        do {
            try recordInstalled(root.path, record, claimed: paths)
        } catch {
            // Unpacked but not recorded (installed.json could not be written, a full disk most likely): nothing lists these
            // files, so nothing could ever remove them. Drop them as a failed unpack does; the claim is already given back.
            dropUnrecorded(root.path, placed: paths, claimed: [])
            throw error
        }
        dropPartial(partialDir, sha)
        emit(pack, "done", have, nil)
    }

    /// Deletes all that is left of a pack's download, and stops what still transfers.
    private func dropPartial(_ dir: URL, _ sha: String) {
        transfers.cancel(pack: sha)
        let names = (try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []
        for name in names where name.hasPrefix(sha) {
            try? FileManager.default.removeItem(at: dir.appendingPathComponent(name))
        }
    }

    // MARK: - Add from a file

    /// Settings > Downloaded media > Add from a file (#1621): the system's file picker, for an all-media file (a zip of
    /// the packs' own zips, each named `<sha256>.zip`; `scripts/assets-all-media.mjs` writes it). Answers `packs`, the
    /// checksums of the packs in the chosen file (none for any other file), or null when the player closed the picker.
    /// `install({ fromFile: true })` then reads the packs from it.
    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController else {
                call.reject("no window")
                return
            }
            // A picker still up (a second press) is answered as closed.
            self.pickCall?.resolve(["packs": NSNull()])
            self.pickCall = call
            // Opened in place: a copy of the file would take its whole size again.
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.data], asCopy: false)
            picker.delegate = self
            host.present(picker, animated: true)
        }
    }

    /// The packs' zips in an all-media file, by checksum (lower case).
    private static func packsInFile(_ handle: FileHandle) throws -> [String: StoreZip.Entry] {
        let size = try handle.seekToEnd()
        var out: [String: StoreZip.Entry] = [:]
        for entry in try StoreZip.entries(handle, fileSize: size) where entry.name.hasSuffix(".zip") {
            let sha = String(entry.name.dropLast(4))
            if validSha256(sha) {
                out[sha.lowercased()] = entry
            }
        }
        return out
    }

    /// Opens the chosen file for `body`: a file outside the app's own folders is readable only between the two calls.
    private static func reading<T>(_ url: URL, _ body: (FileHandle) throws -> T) throws -> T {
        let scoped = url.startAccessingSecurityScopedResource()
        defer {
            if scoped { url.stopAccessingSecurityScopedResource() }
        }
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        return try body(handle)
    }

    /// Copies the pack's zip out of the all-media file `from` to `part`, where a download would have put it.
    private func copyFromFile(_ from: URL, _ pack: Pack, sha: String, to part: URL) throws {
        try MediaPacksPlugin.reading(from) { handle in
            guard let entry = try MediaPacksPlugin.packsInFile(handle)[sha] else {
                throw MediaError("\(MediaPacksPlugin.notInFile): \(pack.name)")
            }
            guard entry.size == pack.size else {
                throw MediaError("\(MediaPacksPlugin.sizeMismatch) (\(entry.size) bytes, expected \(pack.size))")
            }
            var last = Date.distantPast
            try StoreZip.copy(entry, from: handle, to: part.path) { have in
                let now = Date()
                guard now.timeIntervalSince(last) > 0.25 else { return }
                last = now
                self.emit(pack, "download", have, nil)
                if let stop = self.stopReason() {
                    throw MediaError(stop)
                }
            }
        }
    }

    /// Hands iOS every chunk the run still needs, all at once: it wakes a suspended app only when all of them are in, and
    /// holds back what an app asks for in the background. Takes over what an earlier launch left transferring first, and
    /// stops what this run has no use for.
    private func askForAll(_ root: URL, _ todo: [Pack]) {
        transfers.adopt()
        let onlyWifi = isWifiOnly()
        let dir = MediaPacksPlugin.partialDir(root)
        var wanted: [(chunk: MediaChunk, url: URL)] = []
        for pack in todo {
            guard let url = URL(string: pack.url) else { continue }
            let sha = pack.sha256.lowercased()
            let size = MediaPacksPlugin.fileSize(dir.appendingPathComponent(sha + ".zip").path)
            // A partial longer than its pack is dropped by `installOne`.
            let have = size > pack.size ? 0 : size
            for chunk in MediaChunk.missing(sha: sha, total: pack.size, have: have, wifiOnly: onlyWifi) {
                wanted.append((chunk: chunk, url: url))
            }
        }
        let keys = Set(wanted.map { $0.chunk.key })
        transfers.cancel { !keys.contains($0) }
        // What failed in an earlier run is asked for again now, not only when a worker gets to it: the app may be away then.
        for pack in todo {
            transfers.forgetFailures(pack: pack.sha256.lowercased())
        }
        for (chunk, url) in wanted {
            // What is not asked for here, `fetch` asks for when its turn comes.
            guard inFrontSince() != nil, stopReason() == nil else { return }
            if case .missing = transfers.status(chunk, in: dir) {
                transfers.request(chunk, from: url)
            }
        }
    }

    private func isWifiOnly() -> Bool {
        flags.lock()
        defer { flags.unlock() }
        return wifiOnly
    }

    /// Joins the rest of `pack`, from byte `have`, to `part`, chunk by chunk as iOS brings them in.
    private func fetch(
        _ pack: Pack, sha: String, to part: URL, have start: Int, hasher startHasher: SHA256
    ) throws -> (Int, SHA256) {
        guard let url = URL(string: pack.url) else { throw MediaError("bad url \(pack.url)") }
        let fm = FileManager.default
        if !fm.fileExists(atPath: part.path) {
            guard fm.createFile(atPath: part.path, contents: nil) else {
                throw MediaError("could not create \(part.lastPathComponent)")
            }
        }
        var have = start
        var hasher = startHasher
        let out = try FileHandle(forWritingTo: part)
        defer { try? out.close() }
        try out.truncate(atOffset: UInt64(have))

        let dir = part.deletingLastPathComponent()
        let chunks = MediaChunk.missing(sha: sha, total: pack.size, have: have, wifiOnly: isWifiOnly())
        // A chunk that failed in an earlier try is asked for again.
        transfers.forgetFailures(pack: sha)
        let began = Date()
        var said = Date.distantPast
        var offlineSince: Date?
        // Back from having no connection, the transfers get their full time to go on.
        var onlineSince = began
        for (index, chunk) in chunks.enumerated() {
            var landed = false
            while !landed {
                if isCancelled() { throw MediaError(MediaPacksPlugin.cancelled) }
                let stop = stopReason()
                let front = inFrontSince()
                var coming = 0
                for later in chunks[index...] {
                    switch transfers.status(later, in: dir) {
                    case .landed:
                        coming += later.count
                        if later.start == chunk.start { landed = true }
                    case .live(let bytes):
                        coming += min(bytes, later.count)
                    case .failed(let why):
                        throw MediaError(why)
                    case .missing:
                        if front != nil && stop == nil { transfers.request(later, from: url) }
                    }
                }
                let now = Date()
                if now.timeIntervalSince(said) > 0.25 {
                    said = now
                    emit(pack, "download", min(pack.size, max(have, chunk.start + coming)), nil)
                }
                if landed { break }
                // Only now, as what is in already needs no network.
                if let stop = stop { throw MediaError(stop) }
                // A background session waits for a connection for days without a word: the page hears of it here, after
                // long enough that a short loss of signal goes unnoticed.
                if isOffline() {
                    offlineSince = offlineSince ?? now
                } else if offlineSince != nil {
                    offlineSince = nil
                    onlineSince = now
                }
                if let front = front {
                    let news = max(transfers.lastNews(), began, front)
                    let gaveUp = hasGivenUp()
                    let online = gaveUp ? MediaPacksPlugin.secondStall : MediaPacksPlugin.stall
                    if let since = offlineSince {
                        let limit = gaveUp ? MediaPacksPlugin.shortStall : MediaPacksPlugin.stall
                        if now.timeIntervalSince(max(news, since)) > limit { throw MediaError(MediaPacksPlugin.offline) }
                    } else if now.timeIntervalSince(max(news, onlineSince)) > online {
                        // Connected, yet nothing comes: these may be dead connections. Asked for anew at once, not at the
                        // next try, as the app may leave the front before that.
                        transfers.cancel(pack: sha)
                        for later in chunks[index...] {
                            if case .missing = transfers.status(later, in: dir) {
                                transfers.request(later, from: url, first: true)
                            }
                        }
                        throw MediaError(MediaPacksPlugin.timedOut)
                    }
                }
                transfers.wait()
            }

            let file = dir.appendingPathComponent(chunk.fileName)
            let reader = try FileHandle(forReadingFrom: file)
            defer { try? reader.close() }
            // The app may have ended while this chunk was being joined: the part already in is skipped.
            try reader.seek(toOffset: UInt64(have - chunk.start))
            var more = true
            while more {
                more = try autoreleasepool { () -> Bool in
                    guard let data = try reader.read(upToCount: 1 << 16), !data.isEmpty else { return false }
                    try out.write(contentsOf: data)
                    hasher.update(data: data)
                    have += data.count
                    return true
                }
            }
            // On disk before the chunk goes: a power cut must not lose both.
            try out.synchronize()
            try? fm.removeItem(at: file)
            guard have == chunk.end else {
                throw MediaError("incomplete (\(have) of \(pack.size) bytes)")
            }
        }
        return (have, hasher)
    }

    /// Unpacks every file of the zip under `target`, each through a temporary file beside it renamed into place. Every
    /// file is claimed before the first is written; the claim is given back once the pack is recorded (or here, if
    /// unpacking fails). Returns the entry names and the claimed paths.
    private func unpack(_ zipURL: URL, root: String, into target: String, pack: String) throws -> ([String], [String]) {
        let fm = FileManager.default
        let reader = try FileHandle(forReadingFrom: zipURL)
        defer { try? reader.close() }
        let entries = try StoreZip.entries(reader, fileSize: UInt64(MediaPacksPlugin.fileSize(zipURL.path)))
        let paths = try entries.map { try MediaPacksPlugin.safeChild(target, $0.name) }
        claim(paths)
        var files: [String] = []
        var placed: [String] = []
        do {
            for (entry, outPath) in zip(entries, paths) {
                let parent = (outPath as NSString).deletingLastPathComponent
                try fm.createDirectory(atPath: parent, withIntermediateDirectories: true)
                let tmp = MediaPacksPlugin.tempFile(outPath, pack)
                do {
                    try StoreZip.copy(entry, from: reader, to: tmp)
                } catch {
                    try? fm.removeItem(atPath: tmp)
                    throw error
                }
                if rename(tmp, outPath) != 0 {
                    try? fm.removeItem(atPath: tmp)
                    throw MediaError("could not place \(entry.name)")
                }
                placed.append(outPath)
                files.append(entry.name)
            }
        } catch {
            dropUnrecorded(root, placed: placed, claimed: paths)
            throw error
        }
        return (files, paths)
    }

    static func fileSize(_ path: String) -> Int {
        let attributes = try? FileManager.default.attributesOfItem(atPath: path)
        return (attributes?[.size] as? NSNumber)?.intValue ?? 0
    }
}

extension MediaPacksPlugin: UIDocumentPickerDelegate {
    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        let call = pickCall
        pickCall = nil
        guard let url = urls.first else {
            call?.resolve(["packs": NSNull()])
            return
        }
        DispatchQueue.global(qos: .userInitiated).async {
            // Any other file is answered as holding no packs.
            let packs = (try? MediaPacksPlugin.reading(url) { try MediaPacksPlugin.packsInFile($0) }) ?? [:]
            self.flags.lock()
            self.picked = url
            self.flags.unlock()
            call?.resolve(["packs": Array(packs.keys)])
        }
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pickCall?.resolve(["packs": NSNull()])
        pickCall = nil
    }
}

// MARK: - Helpers

struct MediaError: Error {
    let message: String

    init(_ message: String) {
        self.message = message
    }
}

/// One pack the page asked for.
struct Pack {
    let name: String
    let url: String
    let sha256: String
    let dir: String
    let size: Int

    init(_ object: [String: Any]) {
        name = (object["name"] as? String) ?? ""
        url = (object["url"] as? String) ?? ""
        sha256 = (object["sha256"] as? String) ?? ""
        dir = (object["dir"] as? String) ?? ""
        size = (object["size"] as? NSNumber)?.intValue ?? 0
    }
}

/// The packs left to install, in the page's order, shared by the workers.
final class WorkQueue {
    private let lock = NSLock()
    private var packs: [Pack]
    private var index = 0

    init(_ packs: [Pack]) {
        self.packs = packs
    }

    func next() -> Pack? {
        lock.lock()
        defer { lock.unlock() }
        guard index < packs.count else { return nil }
        let pack = packs[index]
        index += 1
        return pack
    }
}

/// One stretch of a pack's zip, fetched by one transfer. Chunks rather than whole packs, because GitHub hands a download
/// on to a link that lasts about an hour: a pack of hundreds of megabytes could not be resumed after that, while each
/// chunk asks GitHub anew. They start at multiples of `size`, so every launch cuts a pack the same way.
struct MediaChunk {
    static let size = 16 * 1024 * 1024

    let sha: String
    let start: Int
    /// The byte after the last.
    let end: Int
    /// The whole zip's size.
    let total: Int
    let wifiOnly: Bool

    var count: Int { end - start }
    var isWholeFile: Bool { start == 0 && end == total }
    var fileName: String { "\(sha).\(start)-\(end).chunk" }
    /// Kept with the transfer (`taskDescription`), so a later launch knows what it is.
    var key: String { "\(sha).\(start).\(end).\(total).\(wifiOnly ? "wifi" : "any")" }

    /// The chunks of a pack that hold a byte past `have`.
    static func missing(sha: String, total: Int, have: Int, wifiOnly: Bool) -> [MediaChunk] {
        var out: [MediaChunk] = []
        var start = (have / size) * size
        while start < total {
            let end = min(start + size, total)
            out.append(MediaChunk(sha: sha, start: start, end: end, total: total, wifiOnly: wifiOnly))
            start = end
        }
        return out
    }
}

extension MediaChunk {
    init?(key: String?) {
        let parts = (key ?? "").split(separator: ".").map { String($0) }
        guard parts.count == 5, MediaPacksPlugin.validSha256(parts[0]),
              let start = Int(parts[1]), let end = Int(parts[2]), let total = Int(parts[3]),
              start >= 0, end > start, total >= end else { return nil }
        self.init(sha: parts[0], start: start, end: end, total: total, wifiOnly: parts[4] == "wifi")
    }
}

/// The transfers iOS runs for the app, in a process of its own (#1621): they go on while the app is suspended and after
/// iOS ends it, but not once the player swipes the app away, which cancels them.
///
/// Made at every launch (AppDelegate), also one iOS makes in the background with no page: that is what hands over the
/// chunks that arrived meanwhile. All it does with one is check it and put it in `.partial`; putting packs together is
/// the plugin's work, when the page next asks for them.
final class MediaTransfers: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
    static let shared = MediaTransfers()
    static let identifier = "com.quincarter.marvelchampions.media-packs"

    enum Status {
        case landed
        case failed(String)
        /// Under way, with this many bytes in.
        case live(Int)
        case missing
    }

    /// Called when iOS woke the app for its transfers. Main thread only.
    var onWake: (() -> Void)?
    /// Tells iOS the app is done with what it was woken for. Main thread only.
    private var finishEvents: (() -> Void)?

    /// Guards everything below, and is signalled when a transfer ends.
    private let gate = NSCondition()
    /// The transfers this run wants, by chunk key. One that was cancelled is not here, so its end is not heard.
    private var live: [String: URLSessionTask] = [:]
    private var received: [String: Int] = [:]
    private var failures: [String: String] = [:]
    private var news = Date()
    private var lastLanded = Date()
    private var adopted = false

    private let created = Date()
    private var session: URLSession!

    override private init() {
        super.init()
        let config = URLSessionConfiguration.background(withIdentifier: MediaTransfers.identifier)
        // The player asked for it and waits: now, not when the phone is next charging.
        config.isDiscretionary = false
        config.sessionSendsLaunchEvents = true
        config.urlCache = nil
        config.httpMaximumConnectionsPerHost = MediaPacksPlugin.parallel
        let queue = OperationQueue()
        queue.maxConcurrentOperationCount = 1
        session = URLSession(configuration: config, delegate: self, delegateQueue: queue)
    }

    // MARK: For the app delegate

    /// iOS woke or launched the app for this session. `done` is called once what arrived has been handed over.
    func woken(_ done: @escaping () -> Void) {
        finishEvents = done
        onWake?()
        // Should iOS never say that it was the last of them: it must be told in the end all the same.
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
            self.finishWake()
        }
    }

    private func finishWake() {
        let done = finishEvents
        finishEvents = nil
        done?()
    }

    // MARK: For the plugin

    /// Takes over the transfers an earlier launch left, the first time it is called. Waits for iOS to list them and to
    /// hand over what ended while the app was gone, so those chunks are not asked for again. Not on the main thread.
    func adopt() {
        gate.lock()
        let done = adopted
        adopted = true
        gate.unlock()
        if done { return }
        let listed = DispatchSemaphore(value: 0)
        session.getAllTasks { tasks in
            self.gate.lock()
            for task in tasks where task.state == .running || task.state == .suspended {
                guard let chunk = MediaChunk(key: task.taskDescription), self.live[chunk.key] == nil else {
                    task.cancel()
                    continue
                }
                self.live[chunk.key] = task
                self.received[chunk.key] = Int(task.countOfBytesReceived)
                if task.state == .suspended { task.resume() }
            }
            self.gate.unlock()
            listed.signal()
        }
        _ = listed.wait(timeout: .now() + 10)
        let limit = Date().addingTimeInterval(8)
        while Date() < limit {
            gate.lock()
            let landed = lastLanded
            gate.unlock()
            let now = Date()
            if now.timeIntervalSince(created) > 3 && now.timeIntervalSince(landed) > 1 { break }
            Thread.sleep(forTimeInterval: 0.25)
        }
    }

    /// `first`: ahead of what other packs have waiting, for a pack a worker is on.
    func request(_ chunk: MediaChunk, from url: URL, first: Bool = false) {
        var request = URLRequest(url: url)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        // What `metered` calls mobile data. iOS holds the transfer until another connection is there.
        request.allowsExpensiveNetworkAccess = !chunk.wifiOnly
        if !chunk.isWholeFile {
            request.setValue("bytes=\(chunk.start)-\(chunk.end - 1)", forHTTPHeaderField: "Range")
        }
        gate.lock()
        defer { gate.unlock() }
        guard live[chunk.key] == nil else { return }
        let task = session.downloadTask(with: request)
        task.taskDescription = chunk.key
        if first {
            task.priority = URLSessionTask.highPriority
        }
        // With room for the headers, as the property asks.
        task.countOfBytesClientExpectsToSend = 4096
        task.countOfBytesClientExpectsToReceive = Int64(chunk.count + 16384)
        failures[chunk.key] = nil
        live[chunk.key] = task
        received[chunk.key] = 0
        task.resume()
    }

    func status(_ chunk: MediaChunk, in dir: URL) -> Status {
        // Under the lock from the first look: a chunk is put in place before its transfer leaves `live`.
        gate.lock()
        defer { gate.unlock() }
        if FileManager.default.fileExists(atPath: dir.appendingPathComponent(chunk.fileName).path) { return .landed }
        if let why = failures[chunk.key] { return .failed(why) }
        if live[chunk.key] != nil { return .live(received[chunk.key] ?? 0) }
        return .missing
    }

    /// Stops the transfers whose key `which` picks. Chunks already in stay.
    func cancel(_ which: (String) -> Bool) {
        gate.lock()
        var stopped: [URLSessionTask] = []
        for key in Array(live.keys) where which(key) {
            if let task = live.removeValue(forKey: key) {
                stopped.append(task)
            }
            received[key] = nil
        }
        gate.broadcast()
        gate.unlock()
        for task in stopped {
            task.cancel()
        }
    }

    func cancel(pack sha: String) {
        cancel { $0.hasPrefix(sha) }
    }

    /// Stops every transfer no run here follows: those an earlier launch left that `adopt` has not taken over.
    func cancelUnclaimed() {
        session.getAllTasks { tasks in
            self.gate.lock()
            let left = tasks.filter { task in
                guard let key = task.taskDescription else { return true }
                return !self.follows(key, task)
            }
            self.gate.unlock()
            for task in left {
                task.cancel()
            }
        }
    }

    func forgetFailures(pack sha: String) {
        gate.lock()
        for key in Array(failures.keys) where key.hasPrefix(sha) {
            failures[key] = nil
        }
        gate.unlock()
    }

    /// When a byte last arrived, or a transfer ended.
    func lastNews() -> Date {
        gate.lock()
        defer { gate.unlock() }
        return news
    }

    /// Waits a moment, or until a transfer ends.
    func wait() {
        gate.lock()
        _ = gate.wait(until: Date().addingTimeInterval(0.25))
        gate.unlock()
    }

    // MARK: From iOS, on the session's serial queue

    /// Checks that `file` is the chunk it was asked for, and puts it in `.partial`.
    private static func land(_ chunk: MediaChunk, _ response: HTTPURLResponse?, _ file: URL) throws {
        let status = response?.statusCode ?? 0
        // Asked for bytes past its end: the release's file is shorter than the manifest says.
        if status == 416 {
            throw MediaError("\(MediaPacksPlugin.sizeMismatch) (HTTP 416, expected \(chunk.total))")
        }
        guard status == 206 || (chunk.isWholeFile && status / 100 == 2) else { throw MediaError("HTTP \(status)") }
        if status == 206 {
            let range = response?.value(forHTTPHeaderField: "Content-Range") ?? ""
            // `bytes <first>-<last>/<total>`
            let numbers = range.split(whereSeparator: { !("0"..."9").contains($0) }).compactMap { Int($0) }
            let total = range.split(separator: "/").last.flatMap { Int($0) }
            if let total = total, total != chunk.total {
                throw MediaError("\(MediaPacksPlugin.sizeMismatch) (\(total) bytes, expected \(chunk.total))")
            }
            // A transfer iOS took up again itself may answer for its last stretch only: a later start is right, and the
            // file's size below and the pack's checksum tell whether it was joined right.
            guard numbers.count == 3, numbers[0] >= chunk.start, numbers[0] < chunk.end, numbers[1] == chunk.end - 1 else {
                throw MediaError("wrong part (\(range))")
            }
        }
        let size = MediaPacksPlugin.fileSize(file.path)
        guard size == chunk.count else {
            let what = chunk.isWholeFile ? MediaPacksPlugin.sizeMismatch : "incomplete"
            throw MediaError("\(what) (\(size) bytes, expected \(chunk.count))")
        }
        let dir = MediaPacksPlugin.partialDir(try MediaPacksPlugin.mediaRoot())
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let place = dir.appendingPathComponent(chunk.fileName)
        try? FileManager.default.removeItem(at: place)
        try FileManager.default.moveItem(at: file, to: place)
    }

    /// True when `task` is the transfer this run follows for `key`. The caller holds `gate`.
    private func follows(_ key: String, _ task: URLSessionTask) -> Bool {
        live[key]?.taskIdentifier == task.taskIdentifier
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didFinishDownloadingTo location: URL
    ) {
        // The file is gone once this returns, so it is moved here, whether or not a run waits for it.
        guard let chunk = MediaChunk(key: downloadTask.taskDescription) else { return }
        var problem: String?
        do {
            try MediaTransfers.land(chunk, downloadTask.response as? HTTPURLResponse, location)
        } catch {
            problem = MediaPacksPlugin.message(error)
        }
        gate.lock()
        lastLanded = Date()
        if let problem = problem, follows(chunk.key, downloadTask) {
            failures[chunk.key] = problem
        }
        gate.unlock()
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didWriteData bytesWritten: Int64,
        totalBytesWritten: Int64,
        totalBytesExpectedToWrite: Int64
    ) {
        guard let chunk = MediaChunk(key: downloadTask.taskDescription) else { return }
        // Only of an answer that is the file: an error page may be longer than a small chunk, and `land` names it.
        let status = (downloadTask.response as? HTTPURLResponse)?.statusCode ?? 0
        gate.lock()
        news = Date()
        var tooMuch = false
        if follows(chunk.key, downloadTask) {
            received[chunk.key] = Int(totalBytesWritten)
            // More than was asked for: a server that ignores the range would send the whole pack for every chunk.
            let bytes = max(totalBytesWritten, totalBytesExpectedToWrite)
            if status / 100 == 2 && bytes > Int64(chunk.count) {
                tooMuch = true
                let what = chunk.isWholeFile ? MediaPacksPlugin.sizeMismatch : "wrong part"
                failures[chunk.key] = "\(what) (\(bytes) bytes, expected \(chunk.count))"
                live[chunk.key] = nil
                received[chunk.key] = nil
                gate.broadcast()
            }
        }
        gate.unlock()
        if tooMuch {
            downloadTask.cancel()
        }
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        guard let key = task.taskDescription else { return }
        gate.lock()
        if follows(key, task) {
            news = Date()
            live[key] = nil
            received[key] = nil
            if let error = error, failures[key] == nil {
                // Not ours (those left `live` before): iOS stopped it. Its own word for that is the page's "cancelled".
                let stopped = (error as? URLError)?.code == .cancelled
                failures[key] = stopped ? "stopped by the system" : error.localizedDescription
            }
        }
        gate.broadcast()
        gate.unlock()
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
        DispatchQueue.main.async {
            self.finishWake()
        }
    }
}

/// A reader for the media bundles' zips (`scripts/lib/assets.mjs` `writeZip`): STORE only, UTF-8 names, no zip64, no
/// encryption. Anything else is refused rather than half read.
enum StoreZip {
    struct Entry {
        let name: String
        /// Where the file's bytes start in the zip.
        let offset: UInt64
        let size: Int
    }

    private static func u16(_ b: [UInt8], _ i: Int) -> Int {
        return Int(b[i]) | (Int(b[i + 1]) << 8)
    }

    private static func u32(_ b: [UInt8], _ i: Int) -> Int {
        return Int(b[i]) | (Int(b[i + 1]) << 8) | (Int(b[i + 2]) << 16) | (Int(b[i + 3]) << 24)
    }

    private static func read(_ handle: FileHandle, at offset: UInt64, count: Int) throws -> [UInt8] {
        try handle.seek(toOffset: offset)
        let data = try handle.read(upToCount: count) ?? Data()
        guard data.count == count else { throw MediaError("zip ends early") }
        return [UInt8](data)
    }

    /// The zip's files (folder entries left out), from its central directory and each file's local header.
    static func entries(_ handle: FileHandle, fileSize: UInt64) throws -> [Entry] {
        guard fileSize >= 22 else { throw MediaError("not a zip file") }
        let tailLength = Int(min(fileSize, UInt64(22 + 0xffff)))
        let tail = try read(handle, at: fileSize - UInt64(tailLength), count: tailLength)
        var eocd = -1
        var i = tailLength - 22
        while i >= 0 {
            if tail[i] == 0x50 && tail[i + 1] == 0x4b && tail[i + 2] == 0x05 && tail[i + 3] == 0x06 {
                eocd = i
                break
            }
            i -= 1
        }
        guard eocd >= 0 else { throw MediaError("not a zip file") }
        let count = u16(tail, eocd + 10)
        let cdSize = u32(tail, eocd + 12)
        let cdOffset = u32(tail, eocd + 16)
        guard UInt64(cdOffset) + UInt64(cdSize) <= fileSize else { throw MediaError("broken zip directory") }
        let cd = try read(handle, at: UInt64(cdOffset), count: cdSize)

        var out: [Entry] = []
        var at = 0
        for _ in 0..<count {
            guard at + 46 <= cd.count, u32(cd, at) == 0x02014b50 else { throw MediaError("broken zip directory") }
            let flags = u16(cd, at + 8)
            let method = u16(cd, at + 10)
            let compressed = u32(cd, at + 20)
            let length = u32(cd, at + 24)
            let nameLength = u16(cd, at + 28)
            let extraLength = u16(cd, at + 30)
            let commentLength = u16(cd, at + 32)
            let localOffset = u32(cd, at + 42)
            guard at + 46 + nameLength <= cd.count,
                  let name = String(bytes: cd[(at + 46)..<(at + 46 + nameLength)], encoding: .utf8) else {
                throw MediaError("bad zip entry name")
            }
            at += 46 + nameLength + extraLength + commentLength
            if name.hasSuffix("/") { continue }
            if flags & 0x1 != 0 { throw MediaError("\(name) is encrypted") }
            if method != 0 || compressed != length { throw MediaError("\(name) is compressed; bundles are STORE") }
            if length == 0xffff_ffff || localOffset == 0xffff_ffff { throw MediaError("\(name) needs zip64") }
            guard MediaPacksPlugin.safeComponents(name) != nil else { throw MediaError("bad entry \(name)") }
            let local = try read(handle, at: UInt64(localOffset), count: 30)
            guard u32(local, 0) == 0x04034b50 else { throw MediaError("broken local header for \(name)") }
            let dataOffset = UInt64(localOffset + 30 + u16(local, 26) + u16(local, 28))
            guard dataOffset + UInt64(length) <= fileSize else { throw MediaError("\(name) runs past the zip") }
            out.append(Entry(name: name, offset: dataOffset, size: length))
        }
        return out
    }

    /// Writes `entry`'s bytes to a new file at `path`, on disk before it returns.
    /// `report` hears the bytes so far, and throws to stop.
    static func copy(
        _ entry: Entry, from handle: FileHandle, to path: String, report: (Int) throws -> Void = { _ in }
    ) throws {
        guard FileManager.default.createFile(atPath: path, contents: nil) else {
            throw MediaError("could not create \(path)")
        }
        let writer = try FileHandle(forWritingTo: URL(fileURLWithPath: path))
        defer { try? writer.close() }
        try handle.seek(toOffset: entry.offset)
        var left = entry.size
        while left > 0 {
            try report(entry.size - left)
            let want = min(left, 1 << 16)
            let copied = try autoreleasepool { () -> Int in
                guard let chunk = try handle.read(upToCount: want), !chunk.isEmpty else {
                    throw MediaError("\(entry.name) ends early")
                }
                try writer.write(contentsOf: chunk)
                return chunk.count
            }
            left -= copied
        }
        // On disk before installed.json lists it: a power cut must not leave a listed pack with empty files.
        try writer.synchronize()
    }
}
