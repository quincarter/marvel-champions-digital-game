import Foundation
import XCTest
@testable import MediaRules

private let sha = String(repeating: "ab", count: 32)
private let other = String(repeating: "cd", count: 32)
private let size = MediaChunk.size

final class MediaChunkTests: XCTestCase {
    private func ranges(total: Int, have: Int) -> [[Int]] {
        MediaChunk.missing(sha: sha, total: total, have: have, wifiOnly: true).map { [$0.start, $0.end] }
    }

    func testCutsAPackTheSameWayWhereverItResumes() {
        let total = 2 * size + 5
        let all = [[0, size], [size, 2 * size], [2 * size, total]]
        XCTAssertEqual(ranges(total: total, have: 0), all)
        XCTAssertEqual(ranges(total: total, have: size - 1), all)
        // A chunk joined to its last byte is not fetched again; one joined in part is.
        XCTAssertEqual(ranges(total: total, have: size), Array(all[1...]))
        XCTAssertEqual(ranges(total: total, have: size + 1), Array(all[1...]))
        XCTAssertEqual(ranges(total: total, have: 2 * size + 4), Array(all[2...]))
        XCTAssertEqual(ranges(total: total, have: total), [])
        XCTAssertEqual(ranges(total: 2 * size, have: 0), Array(all[..<2]))
    }

    func testALaterLaunchReadsAChunkBackFromItsKey() throws {
        for wifiOnly in [true, false] {
            let chunk = MediaChunk.missing(sha: sha, total: size + 5, have: size, wifiOnly: wifiOnly)[0]
            let back = try XCTUnwrap(MediaChunk(key: chunk.key))
            XCTAssertEqual(back.key, chunk.key)
            XCTAssertEqual(back.wifiOnly, wifiOnly)
            XCTAssertEqual(back.fileName, chunk.fileName)
        }
    }

    func testRefusesAKeyThatIsNotAChunks() {
        let bad: [String?] = [
            nil, "", sha, "\(sha).0.5.5", "../../etc.0.5.5.wifi", "\(sha).5.5.9.wifi", "\(sha).0.9.5.wifi",
            "\(sha).-1.5.5.wifi", "\(sha).x.5.5.wifi"
        ]
        for key in bad {
            XCTAssertNil(MediaChunk(key: key), key ?? "nil")
        }
    }

    private func refusal(_ chunk: MediaChunk, _ status: Int, _ range: String?, _ size: Int) -> String? {
        do {
            try chunk.check(status: status, contentRange: range, size: size)
            return nil
        } catch {
            return (error as? MediaError)?.message ?? "\(error)"
        }
    }

    func testTakesOnlyTheAnswerItAskedFor() {
        let chunk = MediaChunk(sha: sha, start: 100, end: 200, total: 250, wifiOnly: false)
        XCTAssertNil(refusal(chunk, 206, "bytes 100-199/250", 100))
        // iOS took the transfer up again: the header names the last stretch, the file is whole.
        XCTAssertNil(refusal(chunk, 206, "bytes 150-199/250", 100))
        XCTAssertEqual(refusal(chunk, 206, "bytes 100-199/250", 99), "incomplete (99 bytes, expected 100)")
        for range in ["bytes 0-199/250", "bytes 200-249/250", "bytes 100-198/250", "", nil] as [String?] {
            XCTAssertEqual(refusal(chunk, 206, range, 100)?.hasPrefix("wrong part"), true, range ?? "nil")
        }
        // The whole file for one chunk (a server that ignores the range), and an error page.
        XCTAssertEqual(refusal(chunk, 200, nil, 250), "HTTP 200")
        XCTAssertEqual(refusal(chunk, 503, nil, 100), "HTTP 503")
    }

    func testAReleaseFileOfAnotherLengthIsFinal() {
        let chunk = MediaChunk(sha: sha, start: 100, end: 200, total: 250, wifiOnly: false)
        XCTAssertEqual(refusal(chunk, 206, "bytes 100-199/260", 100)?.hasPrefix(MediaChunk.sizeMismatch), true)
        XCTAssertEqual(refusal(chunk, 416, nil, 0)?.hasPrefix(MediaChunk.sizeMismatch), true)
        let whole = MediaChunk(sha: sha, start: 0, end: 50, total: 50, wifiOnly: false)
        XCTAssertNil(refusal(whole, 200, nil, 50))
        XCTAssertEqual(refusal(whole, 200, nil, 49)?.hasPrefix(MediaChunk.sizeMismatch), true)
    }
}

final class MediaFilesTests: XCTestCase {
    func testAsksAheadOnlyForWhatTheDiskHasRoomFor() {
        let packs = [(size: 10, onDisk: 0), (size: 30, onDisk: 20), (size: 10, onDisk: 0)]
        // 10 to fetch and 10 to unpack; then 20 and two of the largest; then 30 and three.
        XCTAssertEqual([19, 20, 79, 80, 119, 120].map { MediaFiles.packsAhead(packs, free: $0, unpacking: 3) }, [0, 1, 1, 2, 2, 3])
        XCTAssertEqual(MediaFiles.packsAhead(packs, free: nil, unpacking: 3), 3)
    }

    private var dir = URL(fileURLWithPath: "/")

    override func setUpWithError() throws {
        dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        try FileManager.default.removeItem(at: dir)
    }

    private func put(_ name: String, _ bytes: Int, age: TimeInterval = 0) throws {
        let file = dir.appendingPathComponent(name)
        try Data(count: bytes).write(to: file)
        try FileManager.default.setAttributes([.modificationDate: Date() - age], ofItemAtPath: file.path)
    }

    func testCountsAPacksJoinedPartAndItsChunksTogether() throws {
        try put("\(sha).zip", 10)
        try put("\(sha).16-20.chunk", 4)
        // iOS ended the app while this one was being joined: six of its eight bytes are in the zip already.
        try put("\(sha).4-12.chunk", 8)
        try put("\(other).0-3.chunk", 3)
        try put("notes.txt", 99)
        XCTAssertEqual(MediaFiles.partialBytes(dir), [sha: 16, other: 3])
        XCTAssertEqual(MediaFiles.partialBytes(dir.appendingPathComponent("none")), [:])
    }

    func testDeletesOnlyOldLeftoversNoPackWants() throws {
        let gone = String(repeating: "ef", count: 32)
        try put("\(sha).zip", 1, age: 1000)
        try put("\(other).zip", 1, age: 10)
        try put("\(gone).0-1.chunk", 1, age: 1000)
        MediaFiles.prunePartials(dir, wanted: [sha], now: Date(), maxAge: 100)
        XCTAssertEqual(Set(MediaFiles.partialBytes(dir).keys), [sha, other])
    }
}
