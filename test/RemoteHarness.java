import app.pourline.RemoteServer;
import java.io.*;
/** Runs the real server; forwards /api requests over stdio to the test, which answers from the phone page. */
public class RemoteHarness implements RemoteServer.Host {
    static BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    static RemoteServer s;
    public InputStream asset(String n) throws IOException { return new FileInputStream("assets/" + n); }
    public synchronized String api(String j) { System.out.println("REQ " + j.replace("\n", " ")); try { return in.readLine(); } catch (IOException e) { return null; } }
    public void tooManyAttempts() { s.setCode("222222"); System.out.println("LOCK"); }
    public static void main(String[] a) throws Exception { s = new RemoteServer(new RemoteHarness(), "111111"); System.out.println("PORT " + s.start(0)); Thread.sleep(600000); }
}
