package app.pourline;

import java.util.ArrayList;
import java.util.List;

/** Timemore Black Mirror BLE protocol v1.0.3. Pure Java, no Android imports, so it can be unit tested. */
public final class DotProtocol {
    public static final int NOTIFY = 1, READ = 2, WRITE = 3;
    public static final int WEIGHT = 0x01, TIMER = 0x02, BATTERY = 0x05, UNIT = 0x06, MODE = 0x08,
            POWER_OFF = 0x0B, TARE = 0x0D;
    private static final int MAX_PAYLOAD = 64;

    private DotProtocol() {}

    public static int crc16(byte[] d, int len) {
        int crc = 0xFFFF;
        for (int i = 0; i < len; i++) {
            crc ^= d[i] & 0xFF;
            for (int b = 0; b < 8; b++) crc = (crc & 1) != 0 ? (crc >>> 1) ^ 0xA001 : crc >>> 1;
        }
        return crc;
    }

    /** Builds a full command frame; CRC is sent most significant byte first, like every other field. */
    public static byte[] frame(int op, int cmd, int... payload) {
        byte[] f = new byte[8 + payload.length];
        f[0] = (byte) 0xA5;
        f[1] = 0x5A;
        f[2] = (byte) op;
        f[3] = (byte) cmd;
        f[4] = (byte) (payload.length >> 8);
        f[5] = (byte) payload.length;
        for (int i = 0; i < payload.length; i++) f[6 + i] = (byte) payload[i];
        int crc = crc16(f, f.length - 2);
        f[f.length - 2] = (byte) (crc >> 8);
        f[f.length - 1] = (byte) crc;
        return f;
    }

    public static final class Msg {
        public final int op, cmd;
        public final byte[] p;

        Msg(int op, int cmd, byte[] p) { this.op = op; this.cmd = cmd; this.p = p; }

        public int u8(int i) { return p[i] & 0xFF; }
        public int u16(int i) { return (u8(i) << 8) | u8(i + 1); }
        public int s16(int i) { return (short) u16(i); }
        public int s32(int i) { return (u16(i) << 16) | u16(i + 2); }
    }

    /**
     * Reassembles frames from notifications that may be split or glued together.
     * Real Dots leave the CRC of outgoing frames at 00 00, so it is not checked here.
     */
    public static final class Decoder {
        private byte[] buf = new byte[0];

        public void reset() { buf = new byte[0]; }

        public List<Msg> feed(byte[] in) {
            byte[] b = new byte[buf.length + in.length];
            System.arraycopy(buf, 0, b, 0, buf.length);
            System.arraycopy(in, 0, b, buf.length, in.length);
            List<Msg> out = new ArrayList<Msg>();
            int i = 0;
            while (i < b.length) {
                if ((b[i] & 0xFF) != 0xA5) { i++; continue; }
                if (i + 1 < b.length && b[i + 1] != 0x5A) { i++; continue; }
                if (b.length - i < 6) break;
                int op = b[i + 2] & 0xFF;
                int len = ((b[i + 4] & 0xFF) << 8) | (b[i + 5] & 0xFF);
                if (op < 1 || op > 3 || len > MAX_PAYLOAD) { i += 2; continue; }
                if (b.length - i < 8 + len) break;
                byte[] p = new byte[len];
                System.arraycopy(b, i + 6, p, 0, len);
                out.add(new Msg(op, b[i + 3] & 0xFF, p));
                i += 8 + len;
            }
            buf = new byte[b.length - i];
            System.arraycopy(b, i, buf, 0, buf.length);
            return out;
        }
    }
}
