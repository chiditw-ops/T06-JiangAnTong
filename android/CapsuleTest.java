package cn.jiangantong.capsulewriter;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

public final class CapsuleTest {
    private static byte[] make(String path) {
        byte[] bytes = path.getBytes(StandardCharsets.US_ASCII);
        int length = bytes.length + 1;
        boolean shortUrl = length <= 255;
        int index = shortUrl ? 3 : 6;
        byte[] result = new byte[1 + index + length];
        result[0] = (byte)(shortUrl ? 0xd1 : 0xc1);
        result[1] = 1;
        if (!shortUrl) result[4] = (byte)(length >> 8);
        result[index-1] = (byte)length;
        result[index] = 'U'; result[index+1] = 4;
        System.arraycopy(bytes, 0, result, index+2, bytes.length);
        return result;
    }
    private static void require(boolean condition) {
        if (!condition) throw new AssertionError("Capsule invariant");
    }
    private static void reject(byte[] data) throws Exception {
        try {
            Capsule.load(new ByteArrayInputStream(data));
            throw new AssertionError("Accepted a malformed record");
        } catch (IllegalArgumentException expected) {}
    }
    public static void main(String[] args) throws Exception {
        byte[] id = {1,2,3};
        for (int length : new int[]{64, 174, 175, 176, 500}) {
            String body = Base64.getUrlEncoder().withoutPadding().encodeToString(new byte[length]);
            for (String version : new String[]{"M1.","M2."}) {
                String path = "example.org/33/#"+version+body;
                byte[] data = make(path);
                Capsule c = Capsule.load(new ByteArrayInputStream(data));
                require(c.origin.equals("https://example.org") && Capsule.same(c.file, data));
                require(Capsule.check(true,true,data.length,data.length,id) == Capsule.Decision.READY);
                require(Capsule.check(true,true,data.length-1,data.length,id) == Capsule.Decision.TOO_LARGE);
                reject(make("account@" + path));
                reject(make(path+"."+body));
                reject(make(path.replace("/33/", "/33/?a=b")));
                reject(make(path.replace(version,"M3.")));
                data[0] = 0;
                reject(data);
            }
        }
        require(Capsule.check(false,true,888,100,id) == Capsule.Decision.OCCUPIED);
        require(Capsule.check(true,false,888,100,id) == Capsule.Decision.READ_ONLY);
        require(Capsule.check(true,true,0,100,id) == Capsule.Decision.NO_CAPACITY);
        require(Capsule.check(true,true,888,100,null) == Capsule.Decision.NO_ID);
        require(Capsule.check(true,true,888,0,id) == Capsule.Decision.NO_DATA);
        require(!Capsule.same(id, new byte[]{1,2,4}));
        reject(new byte[8193]);
        System.out.println("PASS NDEF M1/M2 short & long, size edges, file validation, write guards");
    }
}
