package cn.jiangantong.capsulewriter;

import java.io.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import java.util.Locale;

/** Strictly accept the web application's single HTTPS URI record.
 * The key and the plaintext are never needed here. */
final class Capsule {
    final byte[] file;
    final String origin;

    private Capsule(byte[] bytes, String origin) {
        this.file = bytes;
        this.origin = origin;
    }

    private static void require(boolean ok) {
        if (!ok) throw new IllegalArgumentException("Not a capsule NDEF file");
    }

    static Capsule load(InputStream input) throws IOException {
        byte[] block = new byte[1024];
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        int count;
        while ((count = input.read(block)) != -1) {
            require(count > 0 && out.size() + count <= 8192);
            out.write(block, 0, count);
        }
        byte[] data = out.toByteArray();
        require(data.length > 8 && data[1] == 1);
        boolean shortRecord = (data[0] & 255) == 0xd1;
        int offset = shortRecord ? 3 : 6;
        require(shortRecord || (data[0] & 255) == 0xc1);
        int length = data.length - offset - 1;
        require(shortRecord == (length <= 255));
        if (shortRecord) require((data[2] & 255) == length);
        else require(data[2] == 0 && data[3] == 0 &&
                (data[4] & 255) == (length >> 8) && (data[5] & 255) == (length & 255));
        require(data[offset] == 'U' && data[offset+1] == 4);
        for (int i = offset + 2; i < data.length; ++i)
            require(data[i] >= 33 && data[i] <= 126);
        String url = "https://" + new String(data, offset+2, length-1, StandardCharsets.US_ASCII);
        URI uri = URI.create(url);
        require(uri.getHost() != null && uri.getRawUserInfo() == null && uri.getRawQuery() == null);
        require(uri.getPort() <= 65535 && uri.getPort() != 0);
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        require(!host.matches("(.+\\.)?localhost\\.?|127\\..*|0\\.0\\.0\\.0|\\[::1?\\]"));
        String token = uri.getRawFragment();
        require(token != null && token.matches("M[12]\\.[A-Za-z0-9_-]{80,6000}"));
        require(url.indexOf('#') <= 1200 && !url.toLowerCase(Locale.ROOT).matches(".*%(00|0a|0d).*"));
        String body = token.substring(3);
        byte[] payload = Base64.getUrlDecoder().decode(body);
        require(payload.length >= 64 && Base64.getUrlEncoder().withoutPadding().encodeToString(payload).equals(body));
        return new Capsule(data, "https://" + uri.getRawAuthority());
    }

    enum Decision { OCCUPIED, READ_ONLY, NO_CAPACITY, NO_DATA, TOO_LARGE, NO_ID, READY }

    static Decision check(boolean empty, boolean writable, int capacity, int requested, byte[] id) {
        if (!empty) return Decision.OCCUPIED;
        if (!writable) return Decision.READ_ONLY;
        if (capacity <= 0) return Decision.NO_CAPACITY;
        if (requested <= 0) return Decision.NO_DATA;
        if (requested > capacity) return Decision.TOO_LARGE;
        if (id == null || id.length == 0) return Decision.NO_ID;
        return Decision.READY;
    }

    static boolean same(byte[] a, byte[] b) {
        return a != null && a.length > 0 && Arrays.equals(a, b);
    }
}
