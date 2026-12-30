package app.pourline;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONException;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.SecureRandom;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

public final class MainActivity extends Activity implements DotScale.Listener, RemoteServer.Host {
    private static final int REQ_PERMS = 1, REQ_BLUETOOTH = 2, REQ_SAVE = 3, REQ_OPEN = 4;
    private static final int MAX_BACKUP = 40 * 1024 * 1024;
    private static final int PORT = 8080;
    private WebView web;
    private DotScale scale;
    private RemoteServer server;
    private Store store;
    private String backup;
    private int port;
    private String weight;
    private long sentAt;
    private String pendingAddress;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        scale = new DotScale(this, this);
        store = new Store(getApplicationContext());
        web = new WebView(this);
        useCutout();
        colors();
        server = new RemoteServer(this, code(false));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        // A full screen window is not resized for the keyboard, so make room for it here.
        final FrameLayout root = new FrameLayout(this);
        root.addView(web);
        final int keyboard = (int) (150 * getResources().getDisplayMetrics().density);
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
                int bottom = i.getSystemWindowInsetBottom();
                v.setPadding(0, 0, 0, bottom > keyboard ? bottom : 0);
                return i;
            }
        });
        setContentView(root);
        web.loadUrl("file:///android_asset/index.html");
    }

    private boolean dark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    /** Full screen: system bars stay hidden until swiped in. The background follows the chosen color scheme. */
    private void colors() {
        int bg = getSharedPreferences("look", MODE_PRIVATE).getInt("bg", dark() ? 0xFF14236A : 0xFFFBFCFD);
        boolean light = Color.red(bg) * 3 + Color.green(bg) * 6 + Color.blue(bg) > 1400;
        getWindow().setBackgroundDrawable(new ColorDrawable(bg));
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | (light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10 /* LIGHT_NAVIGATION_BAR, API 26 */ : 0));
        web.setBackgroundColor(bg);
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) colors();
    }

    /** Use the area around the camera cutout. A public field since API 28, newer than the SDK used to compile. */
    private void useCutout() {
        if (Build.VERSION.SDK_INT < 28) return;
        try {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1 /* SHORT_EDGES */);
            getWindow().setAttributes(p);
        } catch (ReflectiveOperationException ignored) { }
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        colors();
        emit("t", "theme", "dark", dark());
    }

    @Override protected void onStart() { super.onStart(); scale.setVisible(true); }
    @Override protected void onStop() { scale.setVisible(false); super.onStop(); }

    @Override protected void onDestroy() {
        server.stop();
        scale.release();
        web.destroy();
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("App.back()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    // ---- editing from another device ----

    private String code(boolean fresh) {
        SharedPreferences p = getSharedPreferences("remote", MODE_PRIVATE);
        String c = p.getString("code", null);
        if (c == null || fresh) {
            c = String.format(Locale.US, "%06d", new SecureRandom().nextInt(1000000));
            p.edit().putString("code", c).apply();
        }
        return c;
    }

    private void remote(boolean on) {
        getSharedPreferences("remote", MODE_PRIVATE).edit().putBoolean("on", on).apply();
        if (!on) server.stop();
        else if (!server.running()) try { port = server.start(PORT); } catch (IOException e) { server.stop(); }
        remoteState();
    }

    private void remoteState() {
        String ip = RemoteServer.localAddress();
        emit("t", "server", "on", server.running(), "url", ip == null ? "" : "http://" + ip + ":" + port, "code", code(false));
    }

    @Override public InputStream asset(String name) throws IOException { return getAssets().open(name); }

    /** The page owns the data, so requests are answered there. Called on a server thread. */
    @Override public String api(final String json) {
        final CountDownLatch done = new CountDownLatch(1);
        final String[] out = new String[1];
        runOnUiThread(new Runnable() { @Override public void run() {
            web.evaluateJavascript("App.remote(" + JSONObject.quote(json) + ")", new ValueCallback<String>() {
                @Override public void onReceiveValue(String v) {
                    try {
                        Object o = new JSONTokener(v).nextValue();
                        if (o instanceof String) out[0] = (String) o;
                    } catch (JSONException ignored) { }
                    done.countDown();
                }
            });
        } });
        try { done.await(5, TimeUnit.SECONDS); } catch (InterruptedException e) { return null; }
        return out[0];
    }

    @Override public void tooManyAttempts() {
        server.setCode(code(true));
        runOnUiThread(new Runnable() { @Override public void run() { remoteState(); } });
    }

    // ---- permissions ----

    private String[] needed() {
        if (Build.VERSION.SDK_INT >= 31)
            return new String[]{"android.permission.BLUETOOTH_SCAN", "android.permission.BLUETOOTH_CONNECT"};
        return new String[]{Manifest.permission.ACCESS_FINE_LOCATION};
    }

    private boolean granted() {
        for (String p : needed()) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) return false;
        return true;
    }

    /** Runs scan (address null) or connect once permission and Bluetooth are both available. */
    private void begin(String address) {
        pendingAddress = address;
        if (!granted()) { requestPermissions(needed(), REQ_PERMS); return; }
        if (!scale.isOn()) {
            onState("off", "Bluetooth is off");
            try { startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), REQ_BLUETOOTH); }
            catch (ActivityNotFoundException ignored) { }
            return;
        }
        if (address == null) scale.scan(); else scale.connect(address);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code != REQ_PERMS || r.length == 0) return;
        if (granted()) begin(pendingAddress);
        else onState("denied", Build.VERSION.SDK_INT >= 31
                ? "Pourline needs the Nearby devices permission to reach your scale."
                : "This Android version needs the Location permission to find Bluetooth scales.");
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code == REQ_BLUETOOTH && result == RESULT_OK) begin(pendingAddress);
        if (code != REQ_SAVE && code != REQ_OPEN) return;
        final Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        final String text = backup;
        backup = null;
        if (uri == null) return;
        final boolean save = code == REQ_SAVE;
        new Thread(new Runnable() { @Override public void run() { if (save) writeBackup(uri, text); else readBackup(uri); } }).start();
    }

    // ---- backup files, in a place the person picks ----

    private void pick(Intent i, int request) {
        i.addCategory(Intent.CATEGORY_OPENABLE);
        try { startActivityForResult(i, request); }
        catch (ActivityNotFoundException e) { emit("t", "backup", "error", "This phone has no file picker."); }
    }

    private void report(final Object... kv) { runOnUiThread(new Runnable() { @Override public void run() { emit(kv); } }); }

    private void writeBackup(Uri uri, String text) {
        if (text == null) { report("t", "backup", "error", "Android closed the app before the file was written. Try again."); return; }
        try {
            OutputStream o = getContentResolver().openOutputStream(uri, "wt");
            if (o == null) throw new IOException("no access");
            try { o.write(text.getBytes("UTF-8")); } finally { o.close(); }
            report("t", "backup", "saved", true);
        } catch (IOException e) { report("t", "backup", "error", "The backup could not be written: " + e.getMessage()); }
        catch (SecurityException e) { report("t", "backup", "error", "Android did not allow writing there."); }
    }

    private void readBackup(Uri uri) {
        try {
            InputStream in = getContentResolver().openInputStream(uri);
            if (in == null) throw new IOException("no access");
            try {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] t = new byte[16384];
                for (int n; (n = in.read(t)) > 0; ) { b.write(t, 0, n); if (b.size() > MAX_BACKUP) throw new IOException("the file is too large"); }
                report("t", "backup", "text", b.toString("UTF-8"));
            } finally { in.close(); }
        } catch (IOException e) { report("t", "backup", "error", "The file could not be read: " + e.getMessage()); }
        catch (SecurityException e) { report("t", "backup", "error", "Android did not allow reading that file."); }
    }

    // ---- scale to page ----

    private void emit(String js) { web.evaluateJavascript("App.on(" + js + ")", null); }

    private void emit(Object... kv) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); }
        catch (JSONException ignored) { }
        emit(o.toString());
    }

    @Override public void onState(String state, String message) {
        emit("t", "state", "s", state, "m", message == null ? "" : message);
    }
    @Override public void onFound(String address, String name, int rssi) {
        emit("t", "found", "a", address, "n", name, "r", rssi);
    }
    @Override public void onWeight(double g, double flow, int sec, boolean over) {
        weight = String.format(Locale.US, "App.on({t:'w',w:%.1f,f:%.1f,s:%d,o:%b})", g, flow, sec, over);
        // If the page is still busy with the last reading, keep only the newest instead of queueing up.
        if (sentAt == 0 || SystemClock.elapsedRealtime() - sentAt > 1000) sendWeight();
    }

    private void sendWeight() {
        String js = weight;
        weight = null;
        sentAt = SystemClock.elapsedRealtime();
        web.evaluateJavascript(js, new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                sentAt = 0;
                if (weight != null) sendWeight();
            }
        });
    }

    @Override public void onDelay(long ms) { emit("t", "delay", "ms", ms); }
    @Override public void onBattery(int percent) { emit("t", "bat", "p", percent); }
    @Override public void onTimer(int state) { emit("t", "timer", "s", state); }

    // ---- page to scale ----

    private final class Bridge {
        private void ui(Runnable r) { runOnUiThread(r); }

        @JavascriptInterface public void ready() {
            ui(new Runnable() { @Override public void run() {
                String a = scale.lastAddress();
                if (getSharedPreferences("remote", MODE_PRIVATE).getBoolean("on", false)) remote(true);
                if (a != null && granted() && scale.isOn() && !scale.isActive()) scale.connect(a);
            } });
        }
        @JavascriptInterface public void paint(final String hex) {
            ui(new Runnable() { @Override public void run() {
                try { getSharedPreferences("look", MODE_PRIVATE).edit().putInt("bg", Color.parseColor(hex)).apply(); }
                catch (IllegalArgumentException e) { return; }
                colors();
            } });
        }
        /** The screen saver lowers this window's brightness at night. The phone's own setting is not touched. */
        @JavascriptInterface public void dim(final boolean on) {
            ui(new Runnable() { @Override public void run() {
                WindowManager.LayoutParams p = getWindow().getAttributes();
                float b = on ? .1f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                if (p.screenBrightness == b) return;
                p.screenBrightness = b;
                getWindow().setAttributes(p);
            } });
        }
        @JavascriptInterface public boolean dark() { return MainActivity.this.dark(); }
        @JavascriptInterface public void remote(final boolean on) {
            ui(new Runnable() { @Override public void run() { MainActivity.this.remote(on); } });
        }
        @JavascriptInterface public void remoteState() {
            ui(new Runnable() { @Override public void run() { MainActivity.this.remoteState(); } });
        }
        @JavascriptInterface public void newCode() {
            ui(new Runnable() { @Override public void run() { tooManyAttempts(); } });
        }
        @JavascriptInterface public void measure() {
            ui(new Runnable() { @Override public void run() { scale.measure(); } });
        }
        @JavascriptInterface public String dbLoad() { return store.load(); }
        @JavascriptInterface public String dbWrite(String ops) { return store.write(ops); }
        @JavascriptInterface public void saveBackup(final String name, final String text) {
            ui(new Runnable() { @Override public void run() {
                backup = text;
                pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), REQ_SAVE);
            } });
        }
        @JavascriptInterface public void openBackup() {
            ui(new Runnable() { @Override public void run() { pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), REQ_OPEN); } });
        }
        @JavascriptInterface public boolean known() { return scale.lastAddress() != null; }
        @JavascriptInterface public void scan() {
            ui(new Runnable() { @Override public void run() { begin(null); } });
        }
        @JavascriptInterface public void stopScan() {
            ui(new Runnable() { @Override public void run() { scale.stopScan(); } });
        }
        @JavascriptInterface public void connect(final String a) {
            ui(new Runnable() { @Override public void run() { begin(a); } });
        }
        @JavascriptInterface public void reconnect() {
            ui(new Runnable() { @Override public void run() { begin(scale.lastAddress()); } });
        }
        @JavascriptInterface public void forget() {
            ui(new Runnable() { @Override public void run() {
                boolean ok = scale.forget();
                if (!ok) startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS)); else begin(null);
            } });
        }
        @JavascriptInterface public void disconnect() {
            ui(new Runnable() { @Override public void run() { scale.disconnect(); } });
        }
        @JavascriptInterface public void tare() {
            ui(new Runnable() { @Override public void run() { scale.tare(); } });
        }
        @JavascriptInterface public void timer(final int action) {
            ui(new Runnable() { @Override public void run() { scale.timer(action); } });
        }
        @JavascriptInterface public void powerOff() {
            ui(new Runnable() { @Override public void run() { scale.powerOff(); } });
        }
        @JavascriptInterface public void settings() {
            ui(new Runnable() { @Override public void run() {
                startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", getPackageName(), null)));
            } });
        }
        @JavascriptInterface public void vibrate(final int ms) {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(Math.max(1, Math.min(ms, 1000)));
        }
        @JavascriptInterface public void share(final String title, final String text) {
            ui(new Runnable() { @Override public void run() {
                Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain")
                        .putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(i, title));
            } });
        }
    }
}
