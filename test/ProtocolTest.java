import app.pourline.DotProtocol;
import app.pourline.DotProtocol.*;
import java.util.*;

public class ProtocolTest {
    static int n;
    static byte[] hex(String s) { s = s.replace(" ", ""); byte[] b = new byte[s.length() / 2];
        for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(s.substring(2 * i, 2 * i + 2), 16); return b; }
    static void ok(boolean c, String m) { n++; if (!c) throw new AssertionError(m); }
    static void cmd(String want, int op, int c, int... p) { ok(Arrays.equals(hex(want), DotProtocol.frame(op, c, p)), want); }
    public static void main(String[] a) {
        // command frames known to work on a physical Dot
        cmd("A55A030D000064D1", 3, 0x0D); cmd("A55A03020001011867", 3, 2, 1); cmd("A55A03020001021927", 3, 2, 2);
        cmd("A55A0302000103D9E6", 3, 2, 3); cmd("A55A0306000100E8A7", 3, 6, 0); cmd("A55A030800020100EB31", 3, 8, 1, 0);
        cmd("A55A020500005A51", 2, 5);
        // frames recorded from a physical Dot
        Decoder d = new Decoder();
        ok(d.feed(hex("A55A0101000900000106000000000000 00")).get(0).s32(0) == 262, "26.2 g");
        ok(d.feed(hex("A55A01010009FFFFFE0B00000000000000")).get(0).s32(0) == -501, "-50.1 g");
        Msg r = d.feed(hex("A55A0101000900000261026100000000 00")).get(0); ok(r.s32(0) == 609 && r.s16(4) == 609, "rising");
        ok(d.feed(hex("A55A03060001010000A55A0101000900000000000000000000 00")).size() == 2, "two glued");
        ok(d.feed(hex("A55A02050002036400 00")).get(0).u8(1) == 100, "battery");
        // every split point, with junk in front
        byte[] f = hex("00A5FFA55A0101000900000106000A003D000000");
        for (int i = 1; i < f.length; i++) { Decoder x = new Decoder(); List<Msg> o = new ArrayList<Msg>();
            o.addAll(x.feed(Arrays.copyOfRange(f, 0, i))); o.addAll(x.feed(Arrays.copyOfRange(f, i, f.length)));
            ok(o.size() == 1 && o.get(0).s32(0) == 262 && o.get(0).u16(6) == 61, "split " + i); }
        // absurd length must not stall the stream
        d.reset(); ok(d.feed(hex("A55A0101FFFF A55A0101000900000106000000000000 00")).size() == 1, "bad length");
        System.out.println(n + " protocol checks passed");
    }
}
