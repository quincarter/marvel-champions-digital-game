import Foundation

// The rules of the media downloads that need no iOS: how a pack is cut into chunks, what a transfer's answer must be, and
// what is left on disk. Apart from the plugin so that `swift test` (../Package.swift) can run them on a Mac.

struct MediaError: Error {
    let message: String

    init(_ message: String) {
        self.message = message
    }

    static func text(_ error: Error) -> String {
        (error as? MediaError)?.message ?? error.localizedDescription
    }
}

/// One stretch of a pack's zip, fetched by one transfer. Chunks rather than whole packs, because GitHub hands a download
/// on to a link that lasts about an hour: a pack of hundreds of megabytes could not be resumed after that, while each
/// chunk asks GitHub anew. They start at multiples of `size`, so every launch cuts a pack the same way. Small enough that
/// a slow connection finishes some between two breaks: a transfer that is stopped starts its chunk over.
struct MediaChunk {
    static let size = 4 * 1024 * 1024
    /// How an error starts when the release's file is not as long as the manifest says: no other try can mend that.
    static let sizeMismatch = "size mismatch"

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
        guard have < total else { return [] }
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
        guard parts.count == 5, MediaFiles.validSha256(parts[0]),
              let start = Int(parts[1]), let end = Int(parts[2]), let total = Int(parts[3]),
              start >= 0, end > start, total >= end else { return nil }
        self.init(sha: parts[0], start: start, end: end, total: total, wifiOnly: parts[4] == "wifi")
    }

    /// Throws unless a transfer's answer, `size` bytes long, is this chunk.
    func check(status: Int, contentRange: String?, size: Int) throws {
        // Asked for bytes past its end: the release's file is shorter than the manifest says.
        if status == 416 {
            throw MediaError("\(MediaChunk.sizeMismatch) (HTTP 416, expected \(total))")
        }
        guard status == 206 || (isWholeFile && status / 100 == 2) else { throw MediaError("HTTP \(status)") }
        if status == 206 {
            // `bytes <first>-<last>/<total>`
            let range = contentRange ?? ""
            let numbers = range.split(whereSeparator: { !("0"..."9").contains($0) }).compactMap { Int($0) }
            let whole = range.split(separator: "/").last.flatMap { Int($0) }
            if let whole = whole, whole != total {
                throw MediaError("\(MediaChunk.sizeMismatch) (\(whole) bytes, expected \(total))")
            }
            // A transfer iOS took up again itself may answer for its last stretch only: a later start is right, and the
            // file's size below and the pack's checksum tell whether it was joined right.
            guard numbers.count == 3, numbers[0] >= start, numbers[0] < end, numbers[1] == end - 1 else {
                throw MediaError("wrong part (\(range))")
            }
        }
        guard size == count else {
            let what = isWholeFile ? MediaChunk.sizeMismatch : "incomplete"
            throw MediaError("\(what) (\(size) bytes, expected \(count))")
        }
    }
}

/// The files of unfinished downloads.
enum MediaFiles {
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

    /// The bytes each unfinished download in `dir` has on disk, by the pack's checksum: its joined part, and of its chunks
    /// what lies past that (the one being joined is in both).
    static func partialBytes(_ dir: URL) -> [String: Int] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []
        var joined: [String: Int] = [:]
        for name in names where name.hasSuffix(".zip") && validSha256(String(name.dropLast(4))) {
            joined[String(name.dropLast(4))] = fileSize(dir.appendingPathComponent(name).path)
        }
        var out = joined
        for name in names where name.hasSuffix(".chunk") {
            // `<sha>.<start>-<end>.chunk`
            let parts = name.split(separator: ".")
            guard parts.count == 3, validSha256(String(parts[0])),
                  let start = parts[1].split(separator: "-").first.flatMap({ Int($0) }) else { continue }
            let sha = String(parts[0])
            let end = start + fileSize(dir.appendingPathComponent(name).path)
            out[sha, default: 0] += max(0, end - max(start, joined[sha] ?? 0))
        }
        return out
    }

    /// How many of `packs`, from the first, may come in before any is unpacked, with `free` bytes on the disk (nil: not
    /// known): what they still need, and room to unpack the largest of them, `unpacking` at a time.
    static func packsAhead(_ packs: [(size: Int, onDisk: Int)], free: Int?, unpacking: Int) -> Int {
        guard let free = free else { return packs.count }
        var missing = 0
        var largest = 0
        for (index, pack) in packs.enumerated() {
            missing += max(0, pack.size - pack.onDisk)
            largest = max(largest, pack.size)
            if missing + largest * min(unpacking, index + 1) > free { return index }
        }
        return packs.count
    }

    /// A SHA-256 in ASCII hex. It names the partial file, so nothing else may pass.
    static func validSha256(_ sha: String) -> Bool {
        let bytes = Array(sha.utf8)
        return bytes.count == 64 && bytes.allSatisfy { byte in
            (byte >= 48 && byte <= 57) || (byte >= 65 && byte <= 70) || (byte >= 97 && byte <= 102)
        }
    }

    static func fileSize(_ path: String) -> Int {
        let attributes = try? FileManager.default.attributesOfItem(atPath: path)
        return (attributes?[.size] as? NSNumber)?.intValue ?? 0
    }
}
