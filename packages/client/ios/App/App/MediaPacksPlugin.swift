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
/// expensive (mobile data or a hotspot; Low Data Mode on Wi-Fi is still Wi-Fi), failing the rest with "metered"
/// (also when there is no connection at all),
/// while iOS holds the transfers until there is Wi-Fi again (in the background nothing fails). The page gets `progress` and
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
    static let cancelled = "cancelled"
    static let meteredError = "metered"

    /// The only place packs come from: the content repo's releases (`assets/manifest.json` `repo`).
    static let releases = "https://github.com/quincarter/marvel-champions-content/releases/download/"
    static let installedFile = "installed.json"
    /// A partial download no install asked for in this long is a version that went away; a younger one is a pack the
    /// player stopped and will ask for again, so it stays to resume. The other shells use the same rule.
    static let stalePartial: TimeInterval = 7 * 24 * 60 * 60

    /// How long after the app comes up the page has to ask for what an earlier launch left transferring.
    static let leftoverTime: TimeInterval = 60

    /// Guards `running`, `cancelRequested`, `wifiOnly`, `workersLeft`, `inFront`, `frontSince`, `networkRun`, `gaveUpAt`,
    /// `unasked`, `ahead`, `queue` and `leftBefore`.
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
    /// The chunks the run needs that iOS has not been asked for, as the app left the screen first (`askForRest`).
    private var unasked: [(chunk: MediaChunk, url: URL)] = []
    /// The checksums of the packs the disk has room for before any is unpacked (`askForAll`).
    private var ahead: Set<String> = []
    /// The packs of the run no worker has reached.
    private var queue: WorkQueue?
    /// The checksums of the packs that had something on disk before the run asked for anything.
    private var leftBefore: Set<String> = []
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
                guard let self = self, self.isInstalling() else { return }
                self.beginBackgroundTime()
            }
        }
    }

    @objc private func becameActive() {
        setInFront(true)
        // The time asked for last may have run out in the background: ask again, ready for the next time.
        if isInstalling() {
            beginBackgroundTime()
        }
        // Nothing stops for mobile data in the background, so a Wi-Fi-only install looks again now.
        networkChanged()
        // What the app was away for when the run asked for its chunks.
        DispatchQueue.global(qos: .utility).async {
            self.askForRest()
            self.emitQueued()
        }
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
            MediaFiles.prunePartials(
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
                // Unknown is null, never 0: the page reads 0 as a full disk and would refuse every download.
                let free: Any = MediaPacksPlugin.freeBytes(root).map { $0 as Any } ?? NSNull()
                call.resolve([
                    "root": root.path,
                    "installed": installed,
                    "running": self.isRunning(),
                    "checking": self.isChecking(),
                    "freeBytes": free,
                    "metered": self.metered(),
                    "partials": MediaFiles.partialBytes(MediaPacksPlugin.partialDir(root)),
                    "mobileData": self.transfers.onMobileData(),
                    "resumes": true
                ])
            } catch {
                call.reject(MediaPacksPlugin.message(error))
            }
        }
    }

    private static func freeBytes(_ root: URL) -> Int? {
        let values = try? root.resourceValues(
            forKeys: [.volumeAvailableCapacityForImportantUsageKey, .volumeAvailableCapacityKey])
        return values?.volumeAvailableCapacityForImportantUsage.map { Int($0) } ?? values?.volumeAvailableCapacity
    }

    @objc func cancel(_ call: CAPPluginCall) {
        flags.lock()
        cancelRequested = true
        unasked = []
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
        unasked = []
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
            if !MediaFiles.validSha256(pack.sha256) {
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
        let keep = Set((call.options?["keep"] as? [String] ?? []).map { $0.lowercased() })
        // Partial downloads of versions no longer asked for would stay forever; a pack the player stopped and left out
        // of this install is kept, to resume.
        let wanted = Set(todo.map { $0.sha256.lowercased() })
        MediaFiles.prunePartials(
            MediaPacksPlugin.partialDir(root),
            wanted: wanted.union(keep),
            now: Date(),
            maxAge: MediaPacksPlugin.stalePartial
        )

        let work = WorkQueue(todo)
        flags.lock()
        if !fromFile { networkRun = true }
        queue = work
        leftBefore = Set(MediaFiles.partialBytes(MediaPacksPlugin.partialDir(root)).keys)
        workersLeft = MediaPacksPlugin.parallel
        flags.unlock()
        beginBackgroundTime()
        emitQueued()
        let first = Thread { [self] in
            if fromFile {
                // What an earlier launch still transfers of these packs is not needed any more.
                self.transfers.cancelUnclaimed(of: wanted)
            } else {
                self.askForAll(root, todo, keep: keep)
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

    /// Workers are putting packs together: not a check or a removal, which end without `workerDone`.
    private func isInstalling() -> Bool {
        flags.lock()
        defer { flags.unlock() }
        return workersLeft > 0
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

    /// The workers look at the connection again at once: a Wi-Fi-only install stops when it turns metered.
    private func networkChanged() {
        transfers.nudge()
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

    /// Records an unpacked pack in installed.json, then removes the files its old version had and this one dropped,
    /// unless another installed pack holds them or a pack still unpacking has claimed them (this pack's own files are
    /// among its claims). Gives the pack's claim back once it is recorded, or if recording fails, under the same lock
    /// the removals take, so no removal finds a file in neither place.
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
        MediaError.text(error)
    }

    // MARK: - Installing

    private func emit(_ pack: Pack, _ phase: String, _ received: Int, _ error: String?) {
        var data: [String: Any] = ["name": pack.name, "phase": phase, "received": received, "total": pack.size]
        if let error = error {
            data["error"] = error
        }
        send("progress", data)
    }

    /// Says how much of each pack no worker has reached is in already: iOS brings in all of them at once, also with the
    /// game away, and the page's bar must not wait for a worker to count it.
    private func emitQueued() {
        flags.lock()
        let work = running ? queue : nil
        let fromFile = source != nil
        flags.unlock()
        guard let work = work, let root = try? self.root() else { return }
        let bytes = fromFile ? [:] : MediaFiles.partialBytes(MediaPacksPlugin.partialDir(root))
        // No worker can take a pack, and say how it ended, before the page was sent its "queued".
        work.sayLeft(bytes) { pack, have in emit(pack, "queued", have, nil) }
    }

    private func runWorker(_ root: URL, _ work: WorkQueue) {
        while let pack = work.next() {
            emitQueued()
            // Whatever ends a pack ends its transfers too, so that none runs on after the page heard "failed"; but not
            // mobile data (`stopTransfers`).
            let sha = pack.sha256.lowercased()
            // Mobile data alone does not stop a pack here: all of it may be in already (`fetch` looks).
            if isCancelled() {
                transfers.cancel(pack: sha)
                emit(pack, "failed", 0, MediaPacksPlugin.cancelled)
                continue
            }
            let dir = MediaPacksPlugin.partialDir(root)
            var retry = MediaRetry(have: MediaFiles.partialBytes(dir)[sha] ?? 0, gaveUp: hasGivenUp())
            while true {
                let began = Date()
                do {
                    try installOne(root, pack)
                    dropUnasked(sha)
                    break
                } catch {
                    let message = MediaPacksPlugin.message(error)
                    let got = MediaFiles.partialBytes(dir)[sha] ?? 0
                    // Mobile data stops only what still needs the network: with all of it in, a full disk is what failed.
                    let stop = { self.isCancelled() || got < pack.size ? self.stopReason() : nil }
                    let pause = retry.pause(after: message, have: got, heard: transfers.lastNews() > began)
                    var why = stop()
                    if why == nil && (message == MediaPacksPlugin.cancelled || message == MediaPacksPlugin.meteredError) {
                        why = message
                    }
                    if why == nil, let pause = pause {
                        emit(pack, "retry", min(got, pack.size), message)
                        let until = Date().addingTimeInterval(pause)
                        while Date() < until && stop() == nil {
                            Thread.sleep(forTimeInterval: 0.25)
                        }
                        why = stop()
                        if why == nil { continue }
                    } else if message == MediaRetry.offline || message == MediaRetry.timedOut {
                        flags.lock()
                        gaveUpAt = Date()
                        flags.unlock()
                    }
                    // With no connection at all a Wi-Fi-only pack waits for Wi-Fi like one on mobile data.
                    if why == nil && message == MediaRetry.offline && isWifiOnly() {
                        why = MediaPacksPlugin.meteredError
                    }
                    if why == MediaPacksPlugin.meteredError { askAgain(pack, dir) }
                    stopTransfers(sha, why: why ?? message)
                    // One that waits for Wi-Fi is counted from the state's `partials` instead.
                    let left = why == MediaPacksPlugin.meteredError ? 0 : min(got, pack.size)
                    emit(pack, "failed", left, why ?? message)
                    break
                }
            }
        }
    }

    /// Ends the transfers of a pack that failed. Those of a Wi-Fi-only install that met no Wi-Fi stay with iOS, which
    /// holds them until there is Wi-Fi again, so the download goes on even if the game is not opened by then. The page says
    /// that it waits; its next install takes them over, and `cancel` stops them.
    private func stopTransfers(_ sha: String, why: String) {
        if why == MediaPacksPlugin.meteredError { return }
        dropUnasked(sha)
        transfers.cancel(pack: sha)
    }

    /// A pack that waits for Wi-Fi may have a chunk that failed before: iOS has to have all of them to go on by itself.
    private func askAgain(_ pack: Pack, _ dir: URL) {
        guard isWifiOnly(), let url = URL(string: pack.url) else { return }
        let sha = pack.sha256.lowercased()
        let have = MediaFiles.fileSize(dir.appendingPathComponent(sha + ".zip").path)
        transfers.forgetFailures(pack: sha)
        let chunks = MediaChunk.missing(sha: sha, total: pack.size, have: have, wifiOnly: true)
        flags.lock()
        unasked.removeAll { $0.chunk.sha == sha }
        // One the disk had no room for waits until the game is open to unpack the others.
        if ahead.contains(sha) { unasked += chunks.map { (chunk: $0, url: url) } }
        flags.unlock()
        askForRest()
    }

    private func dropUnasked(_ sha: String) {
        flags.lock()
        unasked.removeAll { $0.chunk.sha == sha }
        flags.unlock()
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
            if MediaFiles.fileSize(part.path) > pack.size {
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
        flags.lock()
        let early = leftBefore.contains(sha)
        flags.unlock()
        let fromPartial = (have > 0 || early) && from == nil
        if have < pack.size {
            do {
                (have, hasher) = try fetch(pack, sha: sha, to: part, have: have, hasher: hasher)
            } catch {
                if MediaPacksPlugin.message(error).hasPrefix(MediaChunk.sizeMismatch) {
                    dropPartial(partialDir, sha)
                }
                throw error
            }
        }

        emit(pack, "verify", have, nil)
        let got = hasher.finalize().map { String(format: "%02x", $0) }.joined()
        if got != sha {
            dropPartial(partialDir, sha)
            let mismatch = "\(MediaRetry.checksumMismatch) (\(got))"
            // Only a mismatch over one whole fresh download is final; over a resumed partial, the next try starts over.
            throw MediaError(fromPartial ? "\(MediaRetry.damaged), starting over (\(mismatch))" : mismatch)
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
        flags.lock()
        leftBefore.remove(sha)
        flags.unlock()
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
            if MediaFiles.validSha256(sha) {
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
                throw MediaError("\(MediaRetry.notInFile): \(pack.name)")
            }
            guard entry.size == pack.size else {
                throw MediaError("\(MediaChunk.sizeMismatch) (\(entry.size) bytes, expected \(pack.size))")
            }
            // What a download had of it would only take the room twice.
            dropPartial(part.deletingLastPathComponent(), sha)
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
    /// stops what this run has no use for, but for `keep`: the checksums of packs the page has queued behind this run.
    /// Only as many packs as the disk has room for before any is unpacked; the workers ask for the others in turn.
    private func askForAll(_ root: URL, _ todo: [Pack], keep: Set<String>) {
        transfers.adopt()
        let onlyWifi = isWifiOnly()
        let dir = MediaPacksPlugin.partialDir(root)
        var keys = Set<String>()
        var wanted: [(chunk: MediaChunk, url: URL)] = []
        let onDisk = MediaFiles.partialBytes(dir)
        let ahead = MediaFiles.packsAhead(
            todo.map { (size: $0.size, onDisk: onDisk[$0.sha256.lowercased()] ?? 0) },
            free: MediaPacksPlugin.freeBytes(root), unpacking: MediaPacksPlugin.parallel)
        for (index, pack) in todo.enumerated() {
            guard let url = URL(string: pack.url) else { continue }
            let sha = pack.sha256.lowercased()
            let size = MediaFiles.fileSize(dir.appendingPathComponent(sha + ".zip").path)
            // A partial longer than its pack is dropped by `installOne`.
            let have = size > pack.size ? 0 : size
            for chunk in MediaChunk.missing(sha: sha, total: pack.size, have: have, wifiOnly: onlyWifi) {
                keys.insert(chunk.key)
                if index < ahead { wanted.append((chunk: chunk, url: url)) }
            }
        }
        // A `cancel` while `adopt` listed them may have missed what the page had queued, and no later run stops that.
        transfers.cancel(allBut: keys, keep: isCancelled() ? [] : keep)
        // What failed in an earlier run is asked for again now, not only when a worker gets to it: the app may be away then.
        for pack in todo {
            transfers.forgetFailures(pack: pack.sha256.lowercased())
        }
        flags.lock()
        unasked = cancelRequested ? [] : wanted
        self.ahead = Set(todo.prefix(ahead).map { $0.sha256.lowercased() })
        flags.unlock()
        askForRest()
    }

    /// Asks iOS for what it was not asked for yet, while the app is in front; the rest waits until it is again
    /// (`becameActive`). On mobile data too: iOS holds a Wi-Fi-only transfer until there is Wi-Fi.
    private func askForRest() {
        guard let root = try? self.root() else { return }
        let dir = MediaPacksPlugin.partialDir(root)
        while true {
            flags.lock()
            guard inFront, !cancelRequested, !unasked.isEmpty else {
                flags.unlock()
                return
            }
            let (chunk, url) = unasked.removeFirst()
            flags.unlock()
            // A worker may have asked for it and joined it meanwhile.
            if MediaFiles.fileSize(dir.appendingPathComponent(chunk.sha + ".zip").path) >= chunk.end { continue }
            if case .missing = transfers.status(chunk, in: dir) {
                transfers.request(chunk, from: url)
                // A `cancel` between the two did not see this one yet.
                if isCancelled() { transfers.cancel(pack: chunk.sha) }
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
        var saidQueued = began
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
                let left = Array(chunks[index...])
                for (later, status) in zip(left, transfers.statuses(left, in: dir)) {
                    switch status {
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
                if now.timeIntervalSince(saidQueued) > 2 {
                    saidQueued = now
                    emitQueued()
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
                    let verdict = MediaRetry.stalled(
                        now: now, news: news, offlineSince: offlineSince, onlineSince: onlineSince, gaveUp: hasGivenUp())
                    if verdict == MediaRetry.timedOut {
                        // Connected, yet nothing comes: these may be dead connections. Asked for anew at once, not at the
                        // next try, as the app may leave the front before that.
                        transfers.cancel(pack: sha)
                        for later in chunks[index...] {
                            if case .missing = transfers.status(later, in: dir) {
                                transfers.request(later, from: url, first: true)
                            }
                        }
                    }
                    if let verdict = verdict { throw MediaError(verdict) }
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
        let entries = try StoreZip.entries(reader, fileSize: UInt64(MediaFiles.fileSize(zipURL.path)))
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
    private var said: [String: Int] = [:]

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

    /// Has `say` tell how much of each pack that is left is in, by `bytes` (per checksum), where that is news. `next`
    /// waits until it has.
    func sayLeft(_ bytes: [String: Int], say: (Pack, Int) -> Void) {
        lock.lock()
        defer { lock.unlock() }
        for pack in packs[index...] {
            let sha = pack.sha256.lowercased()
            let have = min(pack.size, bytes[sha] ?? 0)
            if said[sha] == have { continue }
            said[sha] = have
            say(pack, have)
        }
    }
}

extension MediaTransfers {
    static let identifier = "com.quincarter.marvelchampions.media-packs"
    static let shared = MediaTransfers(config: background) {
        MediaPacksPlugin.partialDir(try MediaPacksPlugin.mediaRoot())
    }

    private static var background: URLSessionConfiguration {
        let config = URLSessionConfiguration.background(withIdentifier: identifier)
        // The player asked for it and waits: now, not when the phone is next charging.
        config.isDiscretionary = false
        config.sessionSendsLaunchEvents = true
        config.httpMaximumConnectionsPerHost = MediaPacksPlugin.parallel
        return config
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
