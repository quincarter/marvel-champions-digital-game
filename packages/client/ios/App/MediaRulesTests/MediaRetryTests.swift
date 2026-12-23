import Foundation
import XCTest
@testable import MediaRules

final class MediaRetryTests: XCTestCase {
    func testGivesUpAfterThreeMoreTriesThatBringNothing() {
        var retry = MediaRetry(have: 5, gaveUp: false)
        let pauses = (0..<4).map { _ in retry.pause(after: "HTTP 503", have: 5, heard: false) }
        XCTAssertEqual(pauses, [2, 4, 8, nil])
        // Another pack just failed because nothing arrives: this one does not take as long over it.
        var next = MediaRetry(have: 0, gaveUp: true)
        XCTAssertNil(next.pause(after: MediaRetry.timedOut, have: 0, heard: false))
    }

    func testATryThatBroughtSomethingInDoesNotCountButTheyEndSomeTime() {
        var retry = MediaRetry(have: 0, gaveUp: false)
        var tries = 0
        while tries < 100, retry.pause(after: "HTTP 503", have: tries + 1, heard: true) != nil {
            tries += 1
        }
        XCTAssertGreaterThan(tries, MediaRetry.retries)
        XCTAssertLessThan(tries, 30)
        // Bytes of a chunk that is not whole yet are not on disk, but the transfer is alive.
        var slow = MediaRetry(have: 0, gaveUp: false)
        for _ in 0..<5 { XCTAssertEqual(slow.pause(after: MediaRetry.timedOut, have: 0, heard: true), 2) }
        // After another pack gave up, the connection is back: this one gets its tries, but only once.
        var back = MediaRetry(have: 0, gaveUp: true)
        let pauses = (0..<4).map { _ in back.pause(after: "HTTP 503", have: 0, heard: true) }
        XCTAssertEqual(pauses, [2, 4, 8, nil])
    }

    func testNoOtherTryForWhatItCannotMend() {
        for message in ["\(MediaRetry.checksumMismatch) (ab)", "\(MediaChunk.sizeMismatch) (1)", MediaRetry.offline] {
            var retry = MediaRetry(have: 0, gaveUp: false)
            XCTAssertNil(retry.pause(after: message, have: 9, heard: true), message)
        }
        // A damaged download starts over once.
        var retry = MediaRetry(have: 9, gaveUp: false)
        let damaged = "\(MediaRetry.damaged), starting over"
        XCTAssertEqual(retry.pause(after: damaged, have: 0, heard: false), 2)
        XCTAssertNil(retry.pause(after: damaged, have: 0, heard: false))
    }

    func testSaysWhyNothingArrives() {
        let start = Date(timeIntervalSince1970: 0)
        func verdict(_ after: TimeInterval, offline: Date? = nil, online: Date? = nil, gaveUp: Bool = false) -> String? {
            MediaRetry.stalled(
                now: start + after, news: start, offlineSince: offline, onlineSince: online ?? start, gaveUp: gaveUp)
        }
        XCTAssertNil(verdict(29))
        XCTAssertEqual(verdict(31), MediaRetry.timedOut)
        XCTAssertEqual(verdict(16, gaveUp: true), MediaRetry.timedOut)
        // Each loss and return of the connection gets its full time.
        XCTAssertNil(verdict(40, offline: start + 20))
        XCTAssertEqual(verdict(51, offline: start + 20), MediaRetry.offline)
        XCTAssertNil(verdict(51, online: start + 40))
        XCTAssertEqual(verdict(6, offline: start, gaveUp: true), MediaRetry.offline)
    }
}
