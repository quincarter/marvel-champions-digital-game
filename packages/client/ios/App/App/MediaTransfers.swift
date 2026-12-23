import Foundation

/// The transfers iOS runs for the app, in a process of its own (#1621): they go on while the app is suspended and after
/// iOS ends it, but not once the player swipes the app away, which cancels them.
///
/// Made at every launch (AppDelegate), also one iOS makes in the background with no page: that is what hands over the
/// chunks that arrived meanwhile. All it does with one is check it and put it in `.partial`; putting packs together is
/// the plugin's work, when the page next asks for them.
final class MediaTransfers: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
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
    /// Which wake `finishEvents` belongs to. Main thread only.
    private var wake = 0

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

    /// The folder chunks go to.
    private let dir: () throws -> URL

    init(config: URLSessionConfiguration, dir: @escaping () throws -> URL) {
        self.dir = dir
        super.init()
        config.urlCache = nil
        let queue = OperationQueue()
        queue.maxConcurrentOperationCount = 1
        session = URLSession(configuration: config, delegate: self, delegateQueue: queue)
    }

    // MARK: For the app delegate

    /// iOS woke or launched the app for this session. `done` is called once what arrived has been handed over.
    func woken(_ done: @escaping () -> Void) {
        // An earlier wake iOS never said the end of: its own `done` is due as well.
        finishWake()
        wake += 1
        let mine = wake
        finishEvents = done
        onWake?()
        // Should iOS never say that it was the last of them: it must be told in the end all the same.
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
            if self.wake == mine {
                self.finishWake()
            }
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

    /// The checksums of the packs with a transfer the player allowed on mobile data, one an earlier launch left included.
    /// Not on the main thread.
    func onMobileData() -> [String] {
        let listed = DispatchSemaphore(value: 0)
        let found = NSLock()
        var out: Set<String> = []
        session.getAllTasks { tasks in
            found.lock()
            for task in tasks where task.state == .running || task.state == .suspended {
                if let chunk = MediaChunk(key: task.taskDescription), !chunk.wifiOnly {
                    out.insert(chunk.sha)
                }
            }
            found.unlock()
            listed.signal()
        }
        _ = listed.wait(timeout: .now() + 5)
        found.lock()
        defer { found.unlock() }
        return out.sorted()
    }

    static func urlRequest(_ chunk: MediaChunk, from url: URL) -> URLRequest {
        var request = URLRequest(url: url)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        // What `metered` calls mobile data. iOS holds the transfer until another connection is there.
        request.allowsExpensiveNetworkAccess = !chunk.wifiOnly
        if !chunk.isWholeFile {
            request.setValue("bytes=\(chunk.start)-\(chunk.end - 1)", forHTTPHeaderField: "Range")
        }
        return request
    }

    /// `first`: ahead of what other packs have waiting, for a pack a worker is on.
    func request(_ chunk: MediaChunk, from url: URL, first: Bool = false) {
        let request = MediaTransfers.urlRequest(chunk, from: url)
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
        statuses([chunk], in: dir)[0]
    }

    /// Looks at the folder once for all of `chunks`: a pack has up to some 170 of them, and is looked at many times.
    func statuses(_ chunks: [MediaChunk], in dir: URL) -> [Status] {
        // Under the lock from the first look: a chunk is put in place before its transfer leaves `live`.
        gate.lock()
        defer { gate.unlock() }
        let files = Set((try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? [])
        return chunks.map { chunk in
            if files.contains(chunk.fileName) { return .landed }
            if let why = failures[chunk.key] { return .failed(why) }
            if live[chunk.key] != nil { return .live(received[chunk.key] ?? 0) }
            return .missing
        }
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

    /// Stops what a new run has no use for: all but the chunks in `wanted` (keys) and the packs in `keep` (checksums).
    func cancel(allBut wanted: Set<String>, keep: Set<String>) {
        cancel { !wanted.contains($0) && !keep.contains(String($0.prefix(64))) }
    }

    /// Stops every transfer no run here follows: those an earlier launch left that `adopt` has not taken over.
    /// `packs`: only those of the packs with these checksums.
    func cancelUnclaimed(of packs: Set<String>? = nil) {
        session.getAllTasks { tasks in
            self.gate.lock()
            let left = tasks.filter { task in
                guard let key = task.taskDescription else { return packs == nil }
                if let packs = packs, !packs.contains(String(key.prefix(64))) { return false }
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

    /// Ends every `wait` now.
    func nudge() {
        gate.lock()
        gate.broadcast()
        gate.unlock()
    }

    /// Waits a moment, or until a transfer ends.
    func wait() {
        gate.lock()
        _ = gate.wait(until: Date().addingTimeInterval(0.25))
        gate.unlock()
    }

    // MARK: From iOS, on the session's serial queue

    /// Checks that `file` is the chunk it was asked for, and puts it in `.partial`.
    private func land(_ chunk: MediaChunk, _ response: HTTPURLResponse?, _ file: URL) throws {
        try chunk.check(
            status: response?.statusCode ?? 0,
            contentRange: response?.value(forHTTPHeaderField: "Content-Range"),
            size: MediaFiles.fileSize(file.path)
        )
        let dir = try self.dir()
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
            try land(chunk, downloadTask.response as? HTTPURLResponse, location)
        } catch {
            problem = MediaError.text(error)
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
                let what = chunk.isWholeFile ? MediaChunk.sizeMismatch : "wrong part"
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
