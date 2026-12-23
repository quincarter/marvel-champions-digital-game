import Foundation
import XCTest
@testable import MediaRules

/// Answers a session's requests from `answer`; nil leaves a request open, as iOS leaves one that waits for Wi-Fi.
private final class FakeServer: URLProtocol {
    static var answer: (URLRequest) -> (Int, [String: String], Data)? = { _ in nil }
    /// False: the answer goes on, so only the app can end it.
    static var ends = true

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        guard let (status, headers, body) = FakeServer.answer(request),
              let response = HTTPURLResponse(
                url: request.url!, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else { return }
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: body)
        if FakeServer.ends { client?.urlProtocolDidFinishLoading(self) }
    }
}

final class MediaTransfersTests: XCTestCase {
    private let url = URL(string: "https://example.test/pack.zip")!
    private var dir: URL!
    private var transfers: MediaTransfers!

    override func setUpWithError() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        self.dir = dir
        FakeServer.answer = { _ in nil }
        FakeServer.ends = true
        let config = URLSessionConfiguration.ephemeral
        config.protocolClasses = [FakeServer.self]
        transfers = MediaTransfers(config: config) { dir }
    }

    override func tearDownWithError() throws {
        transfers.cancel { _ in true }
        try FileManager.default.removeItem(at: dir)
    }

    /// The last chunk, 5 bytes long, of a pack of one full chunk and that.
    private func chunk(_ letter: String, wifiOnly: Bool = true) -> MediaChunk {
        let sha = String(repeating: letter, count: 64)
        return MediaChunk.missing(sha: sha, total: MediaChunk.size + 5, have: MediaChunk.size, wifiOnly: wifiOnly)[0]
    }

    private func state(_ chunk: MediaChunk) -> String {
        switch transfers.status(chunk, in: dir) {
        case .landed: return "landed"
        case .failed(let why): return why
        case .live: return "live"
        case .missing: return "missing"
        }
    }

    private func waitWhileLive(_ chunk: MediaChunk) {
        let limit = Date().addingTimeInterval(10)
        while state(chunk) == "live" && Date() < limit { transfers.wait() }
    }

    func testAWifiOnlyTransferMayNotUseMobileData() {
        XCTAssertFalse(MediaTransfers.urlRequest(chunk("a"), from: url).allowsExpensiveNetworkAccess)
        XCTAssertTrue(MediaTransfers.urlRequest(chunk("a", wifiOnly: false), from: url).allowsExpensiveNetworkAccess)
    }

    func testPutsTheStretchItAskedForOnDisk() throws {
        let first = MediaChunk.size
        FakeServer.answer = { request in
            guard request.value(forHTTPHeaderField: "Range") == "bytes=\(first)-\(first + 4)" else { return (400, [:], Data()) }
            return (206, ["Content-Range": "bytes \(first)-\(first + 4)/\(first + 5)"], Data("hello".utf8))
        }
        let part = chunk("a")
        transfers.request(part, from: url)
        waitWhileLive(part)
        XCTAssertEqual(state(part), "landed")
        XCTAssertEqual(try Data(contentsOf: dir.appendingPathComponent(part.fileName)), Data("hello".utf8))
    }

    func testStopsAServerThatSendsTheWholePackForAChunk() {
        FakeServer.answer = { _ in (200, ["Content-Length": "4000000"], Data(count: 1_000_000)) }
        FakeServer.ends = false
        let part = chunk("a")
        transfers.request(part, from: url)
        waitWhileLive(part)
        XCTAssertTrue(state(part).hasPrefix("wrong part"), state(part))
    }

    func testAFailureStandsUntilItIsForgotten() {
        FakeServer.answer = { _ in (404, [:], Data("gone".utf8)) }
        let part = chunk("a")
        transfers.request(part, from: url)
        waitWhileLive(part)
        XCTAssertEqual(state(part), "HTTP 404")
        transfers.forgetFailures(pack: part.sha)
        XCTAssertEqual(state(part), "missing")
    }

    func testACancelledTransferIsNotHeardOverTheOneAskedForAfterIt() {
        let part = chunk("a")
        transfers.request(part, from: url)
        XCTAssertEqual(state(part), "live")
        transfers.cancel(pack: part.sha)
        XCTAssertEqual(state(part), "missing")
        transfers.request(part, from: url)
        // The first one's end arrives meanwhile.
        Thread.sleep(forTimeInterval: 0.5)
        XCTAssertEqual(state(part), "live")
    }

    func testANewRunStopsAllButItsOwnAndTheQueuedPacks() {
        let (own, queued, other) = (chunk("a"), chunk("b"), chunk("c"))
        for part in [own, queued, other] { transfers.request(part, from: url) }
        transfers.cancel(allBut: [own.key], keep: [queued.sha])
        XCTAssertEqual([own, queued, other].map { state($0) }, ["live", "live", "missing"])
    }

    func testTellsIOSOnceForEachWakeThatItIsDone() {
        var done = [0, 0]
        transfers.woken { done[0] += 1 }
        // iOS never said the end of the first.
        transfers.woken { done[1] += 1 }
        XCTAssertEqual(done, [1, 0])
        for _ in 0..<2 { transfers.urlSessionDidFinishEvents(forBackgroundURLSession: .shared) }
        let handed = expectation(description: "the main queue ran")
        DispatchQueue.main.async { handed.fulfill() }
        wait(for: [handed], timeout: 5)
        XCTAssertEqual(done, [1, 1])
    }

    func testNamesOnlyThePacksThePlayerAllowedOnMobileData() {
        transfers.request(chunk("a"), from: url)
        transfers.request(chunk("b", wifiOnly: false), from: url)
        XCTAssertEqual(transfers.onMobileData(), [chunk("b").sha])
    }
}
