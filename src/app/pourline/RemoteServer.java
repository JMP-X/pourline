package app.pourline;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketException;
import java.net.InetSocketAddress;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;

/**
 * Small HTTP server for editing recipes, beans and grinders from another device on the same Wi-Fi.
 * Static files are public; every /api call needs the access code. Pure Java so it can be tested off the phone.
 */
public final class RemoteServer {
    public interface Host {
        InputStream asset(String name) throws IOException;
        /** Handles one JSON request and returns JSON, or null if the app could not answer. */
        String api(String json);
        /** Called after too many wrong codes. The host must choose a new code with setCode. */
        void tooManyAttempts();
    }

    private static final int MAX_BODY = 256 * 1024, MAX_HEAD = 8 * 1024, MAX_WRONG = 10;
    private static final String[][] FILES = {
        {"/", "index.html", "text/html; charset=utf-8"}, {"/app.js", "app.js", "text/javascript; charset=utf-8"},
        {"/tint.js", "tint.js", "text/javascript; charset=utf-8"}, {"/apple-touch-icon.png", "apple-touch-icon.png", "image/png"},
        {"/app.css", "app.css", "text/css; charset=utf-8"}, {"/qrcode.js", "qrcode.js", "text/javascript; charset=utf-8"}, {"/archivo.woff2", "archivo.woff2", "font/woff2"}};

    private final Host host;
    private volatile String code;
    private ServerSocket socket;
    private ExecutorService pool;
    private int wrong;

    public RemoteServer(Host h, String code) { host = h; this.code = code; }

    public void setCode(String c) { synchronized (this) { code = c; wrong = 0; } }
    public boolean running() { return socket != null; }

    public int start(int preferredPort) throws IOException {
        stop();
        ServerSocket s = new ServerSocket();
        s.setReuseAddress(true);
        try { s.bind(new InetSocketAddress(preferredPort), 16); }
        catch (IOException busy) { s.close(); s = new ServerSocket(0, 16); }
        final ServerSocket ss = s;
        socket = ss;
        final ExecutorService p = pool = Executors.newFixedThreadPool(6);
        Thread t = new Thread(new Runnable() { @Override public void run() {
            while (!ss.isClosed()) {
                final Socket c;
                try { c = ss.accept(); } catch (IOException e) { continue; }
                try { p.execute(new Runnable() { @Override public void run() { serve(c); } }); }
                catch (RejectedExecutionException e) { quiet(c); }
            }
        } }, "remote-server");
        t.setDaemon(true);
        t.start();
        return ss.getLocalPort();
    }

    public void stop() {
        if (socket != null) try { socket.close(); } catch (IOException ignored) { }
        if (pool != null) pool.shutdownNow();
        socket = null;
        pool = null;
    }

    /** The phone's own address on Wi-Fi or its hotspot, or null when there is none. */
    public static String localAddress() {
        String best = null;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                String name = n.getName();
                boolean wifi = name.startsWith("wlan") || name.startsWith("swlan") || name.startsWith("ap");
                if (!wifi && !name.startsWith("eth")) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses()))
                    if (a instanceof Inet4Address && a.isSiteLocalAddress() && (best == null || name.equals("wlan0")))
                        best = a.getHostAddress();
            }
        } catch (SocketException ignored) { }
        return best;
    }

    private void serve(Socket c) {
        try {
            c.setSoTimeout(5000);
            InputStream in = new BufferedInputStream(c.getInputStream());
            OutputStream out = c.getOutputStream();
            String head = head(in);
            if (head == null) return;
            String[] lines = head.split("\r\n"), req = lines[0].split(" ");
            if (req.length != 3) { send(out, 400, "text/plain", "Bad request".getBytes("UTF-8")); return; }
            Map<String, String> h = new HashMap<String, String>();
            for (int i = 1; i < lines.length; i++) {
                int k = lines[i].indexOf(':');
                if (k > 0) h.put(lines[i].substring(0, k).trim().toLowerCase(), lines[i].substring(k + 1).trim());
            }
            // Only answer to a plain IP address, so a web page cannot reach us through a rebound domain name.
            String hostName = h.get("host");
            if (hostName == null || !hostName.matches("[0-9.]+(:[0-9]+)?")) { send(out, 403, "text/plain", "Forbidden".getBytes("UTF-8")); return; }
            String path = req[1].split("\\?")[0];
            if (path.equals("/api")) api(in, out, req[0], h); else file(out, req[0], path);
        } catch (IOException ignored) {
        } finally { quiet(c); }
    }

    private void api(InputStream in, OutputStream out, String method, Map<String, String> h) throws IOException {
        if (!method.equals("POST")) { json(out, 405, "{\"error\":\"method\"}"); return; }
        int len;
        try { len = Integer.parseInt(h.get("content-length")); } catch (NumberFormatException e) { len = -1; }
        if (len < 0 || len > MAX_BODY) { json(out, 413, "{\"error\":\"size\"}"); return; }
        byte[] body = new byte[len];
        for (int n = 0; n < len; ) { int r = in.read(body, n, len - n); if (r < 0) return; n += r; }
        String given = h.get("x-code");
        boolean ok, lock = false;
        synchronized (this) {
            ok = given != null && MessageDigest.isEqual(given.getBytes("UTF-8"), code.getBytes("UTF-8"));
            if (!ok && given != null && ++wrong >= MAX_WRONG) { lock = true; wrong = 0; }
        }
        if (lock) host.tooManyAttempts();
        if (!ok) { json(out, 401, "{\"error\":\"code\"}"); return; }
        String r = host.api(new String(body, "UTF-8"));
        if (r == null) json(out, 503, "{\"error\":\"busy\"}"); else json(out, 200, r);
    }

    private void file(OutputStream out, String method, String path) throws IOException {
        if (method.equals("GET")) for (String[] f : FILES) if (f[0].equals(path)) {
            InputStream a = host.asset(f[1]);
            try {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] t = new byte[8192];
                for (int n; (n = a.read(t)) > 0; ) b.write(t, 0, n);
                send(out, 200, f[2], b.toByteArray());
            } finally { a.close(); }
            return;
        }
        send(out, 404, "text/plain", "Not found".getBytes("UTF-8"));
    }

    private static String head(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int match = 0;
        for (int c; (c = in.read()) >= 0; ) {
            b.write(c);
            match = c == (match % 2 == 0 ? '\r' : '\n') ? match + 1 : c == '\r' ? 1 : 0;
            if (match == 4) return b.toString("ISO-8859-1");
            if (b.size() > MAX_HEAD) return null;
        }
        return null;
    }

    private static void json(OutputStream out, int status, String s) throws IOException {
        send(out, status, "application/json; charset=utf-8", s.getBytes("UTF-8"));
    }

    private static void send(OutputStream out, int status, String type, byte[] body) throws IOException {
        out.write(("HTTP/1.1 " + status + " X\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length
            + "\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\n"
            + "Referrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'\r\n\r\n").getBytes("ISO-8859-1"));
        out.write(body);
        out.flush();
    }

    private static void quiet(Socket s) { try { s.close(); } catch (IOException ignored) { } }
}
