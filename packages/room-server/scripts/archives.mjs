// The two archive formats of the room server's downloads (native.mjs), written here so that each file's permission to
// run is set whatever system packs them: Windows' own tools can't.
//
// Both take [{ name, bytes, run }], `name` with forward slashes and `run` for a file that is started.

import { crc32, deflateRawSync, gzipSync } from "node:zlib";

/** A .tar.gz (ustar). */
export function tarGz(files, now = new Date()) {
  const blocks = files.flatMap(({ name, bytes, run }) => {
    if (Buffer.byteLength(name) > 100) throw new Error(`Too long a name for a tar file: ${name}`);
    const header = Buffer.alloc(512);
    const octal = (value, at, length) => header.write(value.toString(8).padStart(length - 1, "0"), at, "ascii");
    header.write(name, 0, "utf8");
    octal(run ? 0o755 : 0o644, 100, 8);
    octal(0, 108, 8);
    octal(0, 116, 8);
    octal(bytes.length, 124, 12);
    octal(Math.floor(now.getTime() / 1000), 136, 12);
    header.write("0", 156, "ascii");
    header.write("ustar\x0000", 257, "ascii");
    // The checksum counts its own field as spaces.
    header.fill(" ", 148, 156);
    const sum = header.reduce((total, byte) => total + byte, 0);
    header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, "ascii");
    return [header, bytes, Buffer.alloc((512 - (bytes.length % 512)) % 512)];
  });
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]), { level: 9 });
}

/** A .zip. */
export function zip(files, now = new Date()) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const entries = [];
  let at = 0;
  for (const { name, bytes, run } of files) {
    const path = Buffer.from(name, "utf8");
    const packed = deflateRawSync(bytes, { level: 9 });
    // From "version needed" to "extra length": the same in a file's own header and in the list at the end.
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0);
    about.writeUInt16LE(0x0800, 2); // the name is UTF-8
    about.writeUInt16LE(8, 4); // deflated
    about.writeUInt16LE(time, 6);
    about.writeUInt16LE(date, 8);
    about.writeUInt32LE(crc32(bytes), 10);
    about.writeUInt32LE(packed.length, 14);
    about.writeUInt32LE(bytes.length, 18);
    about.writeUInt16LE(path.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), about, path, packed);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE((run ? 0o100755 : 0o100644) * 0x10000, 6);
    rest.writeUInt32LE(at, 10);
    // Made by a Unix system, or the permission would not count.
    entries.push(Buffer.from("PK\x01\x02\x14\x03", "latin1"), about, rest, path);
    at += 4 + about.length + path.length + packed.length;
  }
  const list = Buffer.concat(entries);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, list, end]);
}
