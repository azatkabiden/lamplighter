// Saves and game files. Contract: docs/CONTRACTS.md, section "Host". Same order of writing as in serve.py.
import Darwin
import Foundation

struct HostError: Error {
    let code: String
    init(_ code: String) { self.code = code }
    static func disk(_ e: Int32) -> HostError { HostError(e == ENOSPC || e == EDQUOT ? "nospace" : "io") }
}

final class Store: @unchecked Sendable {
    static let limit = 8 * 1024 * 1024
    static let copies = 3
    let dir: String

    init(dir: String) { self.dir = dir }

    /// mine: the folder is ours; taken: another game holds it; shut: it cannot be created or written to, the system's reason is inside.
    enum Lock: Equatable { case mine, taken, shut(String) }

    /// Take the folder. The lock holds while the process lives.
    func lock() -> Lock {
        do {
            try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true, attributes: nil)
        } catch { return .shut(error.localizedDescription) }
        guard open(dir + "/.lock", O_RDWR | O_CREAT | O_EXLOCK | O_NONBLOCK, 0o644) < 0 else { return .mine }
        let e = errno
        return e == EWOULDBLOCK ? .taken : .shut(String(cString: strerror(e)))
    }

    func path(_ key: String, _ n: Int = 0) throws -> String {
        let allowed = Set("abcdefghijklmnopqrstuvwxyz0123456789-".utf8)
        guard (1...32).contains(key.utf8.count), key.utf8.allSatisfy({ allowed.contains($0) }),
              (0...Store.copies).contains(n) else { throw HostError("badkey") }
        return n == 0 ? "\(dir)/\(key).json" : "\(dir)/\(key).\(n).json"
    }

    func load(_ key: String, backup: Int) throws -> String? {
        let file = try path(key, backup)
        guard exists(file) else { return nil }
        // Broken bytes are replaced rather than hiding the file: the page checks the sum.
        return String(decoding: try read(file), as: UTF8.self)
    }

    func save(_ key: String, _ text: String) throws {
        let cur = try path(key)
        let data = Data(text.utf8)
        guard data.count <= Store.limit else { throw HostError("toobig") }
        do {
            try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true, attributes: nil)
        } catch let e as CocoaError where e.code == .fileWriteOutOfSpace {
            throw HostError("nospace")
        } catch { throw HostError("io") }
        let tmp = "\(dir)/\(key).tmp"
        do {
            try write(data, to: tmp)
            guard try read(tmp) == data else { throw HostError("io") }
            try shift(key)
            try move(tmp, cur)
        } catch {
            unlink(tmp)
            throw error
        }
        syncDir()
    }

    func remove(_ key: String) throws {
        // Copies go before the current file: a cut will not leave a removed game "restorable from a copy".
        for n in stride(from: Store.copies, through: 0, by: -1) {
            if unlink(try path(key, n)) != 0 {
                let e = errno
                if e != ENOENT { throw HostError.disk(e) }
            }
        }
    }

    func backups(_ key: String) throws -> [[String: Any]] {
        var out: [[String: Any]] = []
        for n in 1...Store.copies {
            guard let a = try? FileManager.default.attributesOfItem(atPath: try path(key, n)),
                  let date = a[.modificationDate] as? Date, let size = a[.size] as? NSNumber else { continue }
            out.append(["n": n, "time": (date.timeIntervalSince1970 * 1000).rounded(.down), "size": size])
        }
        return out
    }

    /// The current file becomes copy 1 but stays in place until replaced.
    private func shift(_ key: String) throws {
        let cur = try path(key), first = try path(key, 1)
        guard exists(cur) else { return }
        // The last write was cut between the shift and the replacement: the copy is already made.
        if exists(first), let a = inode(cur), let b = inode(first), a == b { return }
        // Shift only up to the first gap, so that old copies survive a cut.
        var n = 1
        while n < Store.copies, exists(try path(key, n)) { n += 1 }
        while n > 1 {
            try move(try path(key, n - 1), try path(key, n))
            n -= 1
        }
        if link(cur, first) != 0 {
            let e = errno
            if e == ENOSPC || e == EDQUOT { throw HostError("nospace") }
            // A disk without hard links.
            let part = "\(dir)/\(key).copy.tmp"
            try write(try read(cur), to: part)
            try move(part, first)
        }
    }

    private func write(_ data: Data, to file: String) throws {
        let fd = open(file, O_WRONLY | O_CREAT | O_TRUNC, 0o644)
        guard fd >= 0 else { throw HostError.disk(errno) }
        defer { close(fd) }
        let bytes = [UInt8](data)
        var done = 0
        while done < bytes.count {
            let n = bytes[done...].withUnsafeBytes { Darwin.write(fd, $0.baseAddress, $0.count) }
            if n < 0 {
                let e = errno
                if e == EINTR { continue }
                throw HostError.disk(e)
            }
            done += n
        }
        // On Mac an ordinary fsync does not bring the data to the disk.
        if fcntl(fd, F_FULLFSYNC) != 0 && fsync(fd) != 0 { throw HostError.disk(errno) }
    }

    private func read(_ file: String) throws -> Data {
        do { return try Data(contentsOf: URL(fileURLWithPath: file)) } catch { throw HostError("io") }
    }

    private func move(_ from: String, _ to: String) throws {
        if rename(from, to) != 0 { throw HostError.disk(errno) }
    }

    private func exists(_ file: String) -> Bool { access(file, F_OK) == 0 }

    private func inode(_ file: String) -> UInt64? {
        let a = try? FileManager.default.attributesOfItem(atPath: file)
        return (a?[.systemFileNumber] as? NSNumber)?.uint64Value
    }

    private func syncDir() {
        let fd = open(dir, O_RDONLY)
        if fd >= 0 {
            _ = fsync(fd)
            close(fd)
        }
    }
}

/// Game files inside the app.
struct Site {
    let root: String

    init(root: String) { self.root = URL(fileURLWithPath: root).resolvingSymlinksInPath().path }

    static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json", "png": "image/png", "jpg": "image/jpeg", "svg": "image/svg+xml",
        "woff2": "font/woff2", "wasm": "application/wasm",
    ]

    /// `path` has no %-codes left: URL.path gives it that way.
    func file(_ path: String) -> (data: Data, type: String)? {
        let parts = path.split(separator: "/").map(String.init)
        guard !parts.contains(".."), !path.contains("\0") else { return nil }
        let name = parts.isEmpty ? "index.html" : parts.joined(separator: "/")
        let url = URL(fileURLWithPath: root + "/" + name).resolvingSymlinksInPath()
        guard url.path.hasPrefix(root + "/"), let data = try? Data(contentsOf: url) else { return nil }
        let ext = url.pathExtension.lowercased()
        let type = Site.types[ext] ?? "application/octet-stream"
        if ext == "bin", data.count > 2, data[0] == 0x1f, data[1] == 0x8b {
            guard let plain = Site.gunzip(data) else { return nil }
            return (plain, type)
        }
        return (data, type)
    }

    static func gunzip(_ data: Data) -> Data? {
        let b = [UInt8](data)
        guard b.count >= 18, b[0] == 0x1f, b[1] == 0x8b, b[2] == 8 else { return nil }
        let flags = b[3]
        var at = 10
        if flags & 4 != 0 { at += 2 + Int(b[at]) + Int(b[at + 1]) << 8 }
        for bit: UInt8 in [8, 16] where flags & bit != 0 {  // name and comment, both end with a zero
            while at < b.count, b[at] != 0 { at += 1 }
            at += 1
        }
        if flags & 2 != 0 { at += 2 }
        let end = b.count - 8
        guard at < end else { return nil }
        let size = (0..<4).reduce(0) { $0 | Int(b[end + 4 + $1]) << (8 * $1) }
        if size == 0 { return Data() }
        // Apple's "zlib" means bare deflate without a header.
        guard let out = try? NSData(data: Data(b[at..<end])).decompressed(using: .zlib) else { return nil }
        let plain = Data(referencing: out)
        return plain.count == size ? plain : nil
    }
}
