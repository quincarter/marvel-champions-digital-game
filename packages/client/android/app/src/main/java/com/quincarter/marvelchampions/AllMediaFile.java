package com.quincarter.marvelchampions;

import java.io.EOFException;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The all-media file of Settings > Downloaded media > Add from a file (#1621): a zip of the media packs' own zips, each
 * stored as it is and named `<sha256>.zip` (`scripts/assets-all-media.mjs` writes it). Read by hand from the zip's
 * directory, because the system's file picker hands over a descriptor, which `ZipFile` cannot open.
 */
final class AllMediaFile {

    /** Where one pack's zip lies in the file. */
    static final class Entry {
        final long offset;
        final long size;

        Entry(long offset, long size) {
            this.offset = offset;
            this.size = size;
        }
    }

    private static final Pattern PACK = Pattern.compile("([0-9a-fA-F]{64})\\.zip");
    private static final int END = 22;

    private AllMediaFile() {}

    /** The packs in the file, by checksum (lower case); none when it is not an all-media file. */
    static Map<String, Entry> packs(FileChannel file) throws IOException {
        Map<String, Entry> out = new LinkedHashMap<>();
        long length = file.size();
        if (length < END) return out;
        int tailLength = (int) Math.min(length, END + 0xffff);
        ByteBuffer tail = read(file, length - tailLength, tailLength);
        int end = tailLength - END;
        while (end >= 0 && tail.getInt(end) != 0x06054b50) end--;
        if (end < 0) return out;
        int count = u16(tail, end + 10);
        long directorySize = u32(tail, end + 12);
        long directoryOffset = u32(tail, end + 16);
        if (directoryOffset + directorySize > length || directorySize > 1 << 24) return out;
        ByteBuffer directory = read(file, directoryOffset, (int) directorySize);
        int at = 0;
        for (int i = 0; i < count; i++) {
            if (at + 46 > directorySize || directory.getInt(at) != 0x02014b50) break;
            int method = u16(directory, at + 10);
            long size = u32(directory, at + 20);
            int nameLength = u16(directory, at + 28);
            long local = u32(directory, at + 42);
            if (at + 46 + nameLength > directorySize) break;
            byte[] name = new byte[nameLength];
            for (int j = 0; j < nameLength; j++) name[j] = directory.get(at + 46 + j);
            at += 46 + nameLength + u16(directory, at + 30) + u16(directory, at + 32);
            Matcher pack = PACK.matcher(new String(name, StandardCharsets.UTF_8));
            if (!pack.matches() || method != 0 || local + 30 > length) continue;
            ByteBuffer header = read(file, local, 30);
            long offset = local + 30 + u16(header, 26) + u16(header, 28);
            if (header.getInt(0) != 0x04034b50 || offset + size > length) continue;
            out.put(pack.group(1).toLowerCase(), new Entry(offset, size));
        }
        return out;
    }

    private static ByteBuffer read(FileChannel file, long at, int count) throws IOException {
        ByteBuffer buffer = ByteBuffer.allocate(count).order(ByteOrder.LITTLE_ENDIAN);
        while (buffer.hasRemaining()) {
            if (file.read(buffer, at + buffer.position()) < 0) throw new EOFException("the file ends early");
        }
        buffer.flip();
        return buffer;
    }

    private static int u16(ByteBuffer b, int at) {
        return b.getShort(at) & 0xffff;
    }

    private static long u32(ByteBuffer b, int at) {
        return b.getInt(at) & 0xffffffffL;
    }
}
