package app.pourline;
import com.sun.net.httpserver.*; import java.io.*; import java.net.InetSocketAddress;
/** Serves the real Store over HTTP so the page under test can use it as window.Native would. */
public class StoreHarness {
    static Store s;
    public static void main(String[] a) throws Exception {
        android.database.sqlite.SQLiteOpenHelper.dir = a[0]; s = new Store(new android.content.Context());
        HttpServer h = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        h.createContext("/", new HttpHandler() { public void handle(HttpExchange x) throws IOException {
            ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] t = new byte[65536]; for (int n; (n = x.getRequestBody().read(t)) > 0; ) b.write(t, 0, n);
            String p = x.getRequestURI().getPath(), r = p.equals("/load") ? s.load() : s.write(b.toString("UTF-8")); byte[] o = r.getBytes("UTF-8");
            x.getResponseHeaders().add("Access-Control-Allow-Origin", "*"); x.sendResponseHeaders(200, o.length == 0 ? -1 : o.length); x.getResponseBody().write(o); x.close(); } });
        h.start(); System.out.println(h.getAddress().getPort()); System.out.flush();
    }
}
