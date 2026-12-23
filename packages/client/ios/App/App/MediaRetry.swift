import Foundation

/// When a pack that failed is tried again, and when it is given up. One for each pack of a run. Apart from the plugin so
/// that `swift test` (../Package.swift) can run it on a Mac.
struct MediaRetry {
    /// Tries after the first, after 2, 4 and 8 seconds.
    static let retries = 3
    /// Tries for one pack, those that brought something in included: a connection or a release that never gets it done
    /// must end some time.
    static let mostTries = 20
    static let checksumMismatch = "checksum mismatch"
    static let notInFile = "not in the file"
    static let offline = "no connection"
    static let timedOut = "the connection timed out"
    /// A download begun in an earlier try had the wrong checksum: it was dropped, and the next try starts over.
    static let damaged = "damaged partial download"

    /// How long no byte may arrive, with the app in front, before a try counts as failed.
    static let stall: TimeInterval = 30
    /// The same once a pack has failed that way, connected or not (`shortStall`), and nothing has arrived since.
    static let secondStall: TimeInterval = 15
    /// The same with no connection, once a pack has failed that way and nothing has arrived since: the rest must not each
    /// take as long.
    static let shortStall: TimeInterval = 5

    private var best: Int
    private var attempt: Int
    private var gaveUp: Bool
    private var tries = 0
    private var dropped = 0

    /// `have`: the bytes of the pack already in. `gaveUp`: a pack failed because nothing arrived, and nothing has since.
    init(have: Int, gaveUp: Bool) {
        best = have
        self.gaveUp = gaveUp
        attempt = gaveUp ? MediaRetry.retries : 0
    }

    /// An error another try can't mend: the release's file is not the one the page named (a bad upload, or a manifest
    /// out of step with the release), so trying again would only download the whole pack again.
    static func isFinal(_ message: String) -> Bool {
        message.hasPrefix(checksumMismatch) || message.hasPrefix(MediaChunk.sizeMismatch) || message.hasPrefix(notInFile)
    }

    /// The seconds to wait before the next try, or nil to give the pack up. `have`: its bytes in now. `heard`: something
    /// arrived during the try.
    mutating func pause(after message: String, have: Int, heard: Bool) -> TimeInterval? {
        tries += 1
        // A try that brought something in does not count: a patchy connection gets there in the end.
        if (have > best || (message == MediaRetry.timedOut && heard)) && tries < MediaRetry.mostTries {
            attempt = 0
        }
        // The connection is back, so this pack gets its tries after all.
        if gaveUp && heard {
            gaveUp = false
            attempt = 0
        }
        // Less than before when a damaged download was dropped: what comes in from here on counts again, once.
        if message.hasPrefix(MediaRetry.damaged) {
            dropped += 1
        }
        best = have
        // The download waited for a connection already before it said there is none.
        if MediaRetry.isFinal(message) || message == MediaRetry.offline || dropped > 1 || attempt >= MediaRetry.retries {
            return nil
        }
        attempt += 1
        return TimeInterval(1 << attempt)
    }

    /// Why a transfer that brings nothing in counts as failed by `now`, or nil. `news`: when something last arrived, or the
    /// app last came to the front. `onlineSince`: when the connection was last back.
    static func stalled(now: Date, news: Date, offlineSince: Date?, onlineSince: Date, gaveUp: Bool) -> String? {
        if let since = offlineSince {
            return now.timeIntervalSince(max(news, since)) > (gaveUp ? shortStall : stall) ? offline : nil
        }
        return now.timeIntervalSince(max(news, onlineSince)) > (gaveUp ? secondStall : stall) ? timedOut : nil
    }
}
