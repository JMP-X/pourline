package app.pourline;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import android.os.SystemClock;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Finds, pairs with, and talks to a Timemore Dot. All state lives on the main thread. */
final class DotScale {
    interface Listener {
        /** state: idle, off, scanning, connecting, pairing, connected, reconnecting, waiting, error */
        void onState(String state, String message);
        void onFound(String address, String name, int rssi);
        void onWeight(double grams, double flow, int seconds, boolean overload);
        void onBattery(int percent);
        /** Round trip to the scale and back through the same queue as the weight, in milliseconds. */
        void onDelay(long ms);
        void onTimer(int state);
    }

    private static final UUID SERVICE = uuid("fff0"), NOTIFY = uuid("fff1"), COMMAND = uuid("fff2"), CCCD = uuid("2902");
    private static final int MAX_RETRIES = 8;

    private static UUID uuid(String s) { return UUID.fromString("0000" + s + "-0000-1000-8000-00805f9b34fb"); }

    private final Context ctx;
    private final Listener out;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final SharedPreferences prefs;
    private final BluetoothAdapter adapter;
    private final DotProtocol.Decoder decoder = new DotProtocol.Decoder();
    private final ArrayDeque<byte[]> queue = new ArrayDeque<byte[]>();
    private final Set<String> seen = new HashSet<String>();

    private BluetoothLeScanner scanner;
    private BluetoothDevice device;
    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic command;
    private boolean wanted, ready, discovering, writing, everReady, grams = true;
    private int attempts;
    private long askedAt, tareAt;
    /** A tare that could not be sent by then is dropped, so it cannot land in the middle of a pour. */
    private static final long TARE_LIFE = 1500;
    /** Address we are listening for before calling it, or null during an ordinary search. */
    private String seeking;
    private boolean found;
    /** Every quick attempt is used up, so listen quietly until the Dot wakes. Only while the app is on screen. */
    private boolean waiting, visible = true;

    DotScale(Context c, Listener l) {
        ctx = c.getApplicationContext();
        out = l;
        prefs = ctx.getSharedPreferences("scale", Context.MODE_PRIVATE);
        BluetoothManager m = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
        adapter = m == null ? null : m.getAdapter();
        IntentFilter f = new IntentFilter(BluetoothDevice.ACTION_BOND_STATE_CHANGED);
        f.addAction(BluetoothAdapter.ACTION_STATE_CHANGED);
        ctx.registerReceiver(receiver, f);
    }

    boolean isOn() { return adapter != null && adapter.isEnabled(); }
    boolean isActive() { return wanted; }
    String lastAddress() { return prefs.getString("address", null); }

    void release() {
        disconnect();
        try { ctx.unregisterReceiver(receiver); } catch (IllegalArgumentException ignored) { }
    }

    // ---- scanning ----

    void scan() {
        stopScan();
        if (!isOn()) { out.onState("off", "Bluetooth is off"); return; }
        close();
        wanted = waiting = false;
        seeking = null;
        seen.clear();
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) { out.onState("off", "Bluetooth is off"); return; }
        out.onState("scanning", null);
        ScanSettings s = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build();
        scanner.startScan(new ArrayList<ScanFilter>(), s, scanCb);
        h.postDelayed(scanTimeout, 20000);
    }

    void stopScan() {
        h.removeCallbacks(scanTimeout);
        h.removeCallbacks(notSeenYet);
        h.removeCallbacks(notSeen);
        h.removeCallbacks(callAnyway);
        if (scanner != null) {
            try { if (isOn()) scanner.stopScan(scanCb); } catch (IllegalStateException ignored) { }
            scanner = null;
        }
    }

    private final Runnable scanTimeout = new Runnable() {
        @Override public void run() {
            stopScan();
            out.onState("idle", seen.isEmpty() ? "nothing" : null);
        }
    };

    private final ScanCallback scanCb = new ScanCallback() {
        @Override public void onScanResult(int type, ScanResult r) {
            if (scanner == null || r.getScanRecord() == null) return;
            String name = r.getScanRecord().getDeviceName();
            if (name == null) name = r.getDevice().getName();
            List<ParcelUuid> ids = r.getScanRecord().getServiceUuids();
            boolean service = ids != null && ids.contains(new ParcelUuid(SERVICE));
            String n = name == null ? "" : name.toLowerCase();
            boolean named = n.contains("timemore") || n.contains("tes017") || (n.contains("dot") && service);
            if (seeking != null) {
                // The device object from a scan also carries the right address type, which a saved address does not.
                if (!r.getDevice().getAddress().equals(seeking)) return;
                device = r.getDevice();
                found = true;
                stopScan();
                seeking = null;
                open();
                return;
            }
            if (!named && !service) return;
            seen.add(r.getDevice().getAddress());
            out.onFound(r.getDevice().getAddress(), name == null || name.isEmpty() ? "Unnamed scale" : name, r.getRssi());
        }

        @Override public void onScanFailed(int code) {
            stopScan();
            if (seeking != null) { seeking = null; open(); return; } // cannot listen, so call it directly
            out.onState("error", "Android refused to scan (code " + code + "). Turn Bluetooth off and on, then try again.");
        }
    };

    // ---- connecting ----

    void connect(String address) {
        stopScan();
        if (!isOn()) { out.onState("off", "Bluetooth is off"); return; }
        close();
        try { device = adapter.getRemoteDevice(address); }
        catch (IllegalArgumentException e) { out.onState("error", "That scale address is not valid."); return; }
        wanted = true;
        everReady = found = waiting = false;
        attempts = 0;
        seek();
    }

    /** Only for the saved Dot with its pairing intact: anything else needs the person. */
    private boolean canWait() {
        return device.getAddress().equals(lastAddress()) && device.getBondState() == BluetoothDevice.BOND_BONDED;
    }

    private void waitForDot() {
        waiting = true;
        everReady = found = false;
        attempts = 0;
        out.onState("waiting", WAITING);
        listen();
    }

    private void listen() {
        if (!wanted || !waiting || !visible || !isOn()) return;
        stopScan();
        scanner = adapter.getBluetoothLeScanner();
        h.postDelayed(callAnyway, 45000);
        if (scanner == null) return;
        seeking = device.getAddress();
        ScanSettings s = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build();
        scanner.startScan(new ArrayList<ScanFilter>(), s, scanCb);
    }

    /** A paired Dot may only answer a direct call, so try one between scans. This also keeps each scan short, as Android wants. */
    private final Runnable callAnyway = new Runnable() {
        @Override public void run() {
            stopScan();
            seeking = null;
            open();
        }
    };

    /** Off screen the Dot is left alone, so another app or phone can use it. */
    void setVisible(boolean v) {
        if (visible == v) return;
        visible = v;
        if (!wanted || !waiting || found) return;
        if (v) { listen(); return; }
        stopScan();
        seeking = null;
        close();
    }

    /** Listen for the Dot before calling it, so a sleeping or busy scale is reported as such and connects once it wakes. */
    private void seek() {
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) { open(); return; }
        seeking = device.getAddress();
        out.onState("connecting", "Looking for your Dot.");
        ScanSettings s = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build();
        scanner.startScan(new ArrayList<ScanFilter>(), s, scanCb);
        h.postDelayed(notSeenYet, 5000);
        h.postDelayed(notSeen, 25000);
    }

    private static final String ASLEEP = "The Dot is not showing up. It is asleep, or another phone is holding it. Press its button to wake it, and turn off Bluetooth on your other phone.";

    private static final String WAITING = "The Dot is asleep, or another phone is holding it. Press its button to wake it and it connects by itself.";

    private final Runnable notSeenYet = new Runnable() {
        @Override public void run() { out.onState("connecting", ASLEEP); }
    };
    private final Runnable notSeen = new Runnable() {
        @Override public void run() { // a paired Dot may only answer a direct call, so try one before giving up
            stopScan();
            seeking = null;
            open();
        }
    };

    /** Drops Android's saved pairing, for when the scale no longer accepts it, and starts a fresh search. */
    boolean forget() {
        String a = lastAddress();
        disconnect();
        prefs.edit().remove("address").apply();
        if (a == null || !isOn()) return true;
        BluetoothDevice d = adapter.getRemoteDevice(a);
        if (d.getBondState() == BluetoothDevice.BOND_NONE) return true;
        try { return (Boolean) BluetoothDevice.class.getMethod("removeBond").invoke(d); }
        catch (ReflectiveOperationException e) { return false; }
        catch (RuntimeException e) { return false; }
    }

    void disconnect() {
        wanted = waiting = false;
        stopScan();
        seeking = null;
        close();
        out.onState("idle", null);
    }

    private void open() {
        if (!wanted || device == null) return;
        close();
        if (!waiting || found) out.onState(everReady ? "reconnecting" : "connecting", !everReady && found ? "Found it. Connecting" + (attempts > 0 ? ", try " + (attempts + 1) + "." : ".") : null);
        gatt = device.connectGatt(ctx, false, cb, BluetoothDevice.TRANSPORT_LE);
        h.postDelayed(watchdog, 12000);
    }

    private void close() {
        h.removeCallbacks(watchdog);
        h.removeCallbacks(retry);
        h.removeCallbacks(prepare);
        h.removeCallbacks(discover);
        h.removeCallbacks(setup);
        h.removeCallbacks(writeTimeout);
        h.removeCallbacks(batteryPoll);
        ready = discovering = writing = false;
        askedAt = 0;
        command = null;
        queue.clear();
        decoder.reset();
        if (gatt != null) {
            // Closing in the same breath can leave the link up, and the Dot then refuses everyone.
            final BluetoothGatt old = gatt;
            gatt = null;
            old.disconnect();
            h.postDelayed(new Runnable() { @Override public void run() { old.close(); } }, 200);
        }
    }

    private void fail(String why) { fail(why, true); }

    /** answered: the Dot itself refused, as opposed to staying silent. Repeated refusals need the person. */
    private void fail(String why, boolean answered) {
        close();
        if (!wanted) return;
        if (waiting && !found) { listen(); return; }
        if (++attempts > MAX_RETRIES || (!everReady && attempts > (found ? 3 : 0))) {
            if (canWait() && (everReady || !found || !answered)) { waitForDot(); return; }
            wanted = false;
            out.onState("error", why);
            return;
        }
        out.onState(everReady ? "reconnecting" : "connecting", null);
        h.postDelayed(retry, Math.min(8000, 500L << attempts));
    }

    private final Runnable retry = new Runnable() { @Override public void run() { open(); } };
    private final Runnable watchdog = new Runnable() {
        @Override public void run() { fail(found ? "The Dot is on but did not finish connecting. Turn it off and on, then try again. If it keeps failing, pair it again." : ASLEEP, false); }
    };
    /** The Dot can glue two frames into one notification, which does not fit in Android's default packet size. */
    private final Runnable prepare = new Runnable() {
        @Override public void run() {
            if (gatt == null || discovering) return;
            gatt.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH);
            h.postDelayed(discover, gatt.requestMtu(247) ? 800 : 0);
        }
    };
    private final Runnable discover = new Runnable() {
        @Override public void run() {
            if (gatt == null || discovering) return;
            discovering = true;
            h.removeCallbacks(watchdog);
            h.postDelayed(watchdog, 15000);
            if (!gatt.discoverServices()) fail("Could not read the scale's services.");
        }
    };

    private final BroadcastReceiver receiver = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (BluetoothAdapter.ACTION_STATE_CHANGED.equals(i.getAction())) {
                int s = i.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1);
                if (s == BluetoothAdapter.STATE_TURNING_OFF || s == BluetoothAdapter.STATE_OFF) {
                    scanner = null;
                    h.removeCallbacks(scanTimeout);
                    h.removeCallbacks(notSeenYet);
                    h.removeCallbacks(notSeen);
                    h.removeCallbacks(callAnyway);
                    seeking = null;
                    close();
                    out.onState("off", "Bluetooth is off");
                } else if (s == BluetoothAdapter.STATE_ON) {
                    if (wanted && waiting) waitForDot(); else if (wanted) { attempts = 0; open(); } else out.onState("idle", null);
                }
                return;
            }
            BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            if (gatt == null || d == null || !d.equals(device)) return;
            int now = i.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, -1);
            int before = i.getIntExtra(BluetoothDevice.EXTRA_PREVIOUS_BOND_STATE, -1);
            if (now == BluetoothDevice.BOND_BONDED) {
                h.postDelayed(prepare, 400);
            } else if (now == BluetoothDevice.BOND_NONE && before == BluetoothDevice.BOND_BONDING) {
                wanted = false;
                close();
                out.onState("error", "Pairing did not complete. Hold the scale's button until it enters pairing mode, then try again.");
            }
        }
    };

    private final BluetoothGattCallback cb = new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(final BluetoothGatt g, final int status, final int state) {
            h.post(new Runnable() { @Override public void run() {
                if (g != gatt) return;
                if (state == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                    if (waiting) found = true;
                    // The Dot only streams over an encrypted link, so pair first.
                    if (device.getBondState() == BluetoothDevice.BOND_BONDED) {
                        h.post(prepare);
                    } else {
                        out.onState("pairing", null);
                        h.removeCallbacks(watchdog);
                        h.postDelayed(watchdog, 45000);
                        if (device.getBondState() == BluetoothDevice.BOND_NONE && !device.createBond())
                            h.postDelayed(prepare, 300);
                    }
                } else if (state == BluetoothProfile.STATE_DISCONNECTED) {
                    fail(everReady ? "The Dot disconnected." : !found ? ASLEEP : "The Dot is on but refused the connection (code " + status
                            + "). Turn it off and on, then try again. If it keeps failing, pair it again.");
                }
            } });
        }

        @Override public void onMtuChanged(final BluetoothGatt g, int mtu, int status) {
            h.post(new Runnable() { @Override public void run() {
                if (g != gatt || discovering) return;
                h.removeCallbacks(discover);
                discover.run();
            } });
        }

        @Override public void onServicesDiscovered(final BluetoothGatt g, final int status) {
            h.post(new Runnable() { @Override public void run() {
                if (g != gatt) return;
                BluetoothGattService s = g.getService(SERVICE);
                BluetoothGattCharacteristic n = s == null ? null : s.getCharacteristic(NOTIFY);
                command = s == null ? null : s.getCharacteristic(COMMAND);
                BluetoothGattDescriptor d = n == null ? null : n.getDescriptor(CCCD);
                if (command == null || d == null) {
                    fail("This device does not speak the Timemore Dot protocol.");
                    return;
                }
                g.setCharacteristicNotification(n, true);
                boolean notify = (n.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0;
                d.setValue(notify ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
                        : BluetoothGattDescriptor.ENABLE_INDICATION_VALUE);
                if (!g.writeDescriptor(d)) fail("Could not subscribe to weight updates.");
            } });
        }

        @Override public void onDescriptorWrite(final BluetoothGatt g, BluetoothGattDescriptor d, final int status) {
            h.post(new Runnable() { @Override public void run() {
                if (g != gatt) return;
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    fail("The scale refused the connection (code " + status
                            + "). The saved pairing no longer works, so pair it again.");
                    return;
                }
                // Weight flows from here on, so show it now and send the setup commands once the link settles.
                h.removeCallbacks(watchdog);
                everReady = grams = true;
                waiting = false;
                attempts = 0;
                out.onState("connected", device.getName());
                h.postDelayed(setup, 500);
            } });
        }

        @Override public void onCharacteristicWrite(final BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            h.post(new Runnable() { @Override public void run() { if (g == gatt) nextWrite(); } });
        }

        @Override public void onCharacteristicChanged(final BluetoothGatt g, BluetoothGattCharacteristic c) {
            byte[] v = c.getValue();
            if (v == null) return;
            final byte[] copy = v.clone();
            h.post(new Runnable() { @Override public void run() { if (g == gatt) receive(copy); } });
        }
    };

    private final Runnable setup = new Runnable() {
        @Override public void run() {
            if (gatt == null) return;
            ready = true;
            // Without this the scale can queue readings faster than the link carries them, and the weight lags.
            gatt.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH);
            prefs.edit().putString("address", device.getAddress()).apply();
            send(DotProtocol.frame(DotProtocol.WRITE, DotProtocol.UNIT, 0));
            // Standard weighing mode. Not in Timemore's document, but other drivers send it and the Dot accepts it.
            send(DotProtocol.frame(DotProtocol.WRITE, DotProtocol.MODE, 1, 0));
            send(DotProtocol.frame(DotProtocol.READ, DotProtocol.TIMER));
            h.postDelayed(batteryPoll, 600);
        }
    };

    private final Runnable batteryPoll = new Runnable() {
        @Override public void run() {
            measure();
            h.postDelayed(this, 60000);
        }
    };

    // ---- commands ----

    /** Asks for the battery level and times the answer. */
    void measure() {
        if (!ready) return;
        askedAt = SystemClock.elapsedRealtime();
        send(DotProtocol.frame(DotProtocol.READ, DotProtocol.BATTERY));
    }

    void tare() {
        tareAt = SystemClock.elapsedRealtime();
        send(DotProtocol.frame(DotProtocol.WRITE, DotProtocol.TARE));
    }

    /** 1 start, 2 pause, 3 reset */
    void timer(int action) { send(DotProtocol.frame(DotProtocol.WRITE, DotProtocol.TIMER, action)); }

    void powerOff() {
        send(DotProtocol.frame(DotProtocol.WRITE, DotProtocol.POWER_OFF));
        wanted = false;
        h.postDelayed(new Runnable() { @Override public void run() { if (!wanted) disconnect(); } }, 700);
    }

    private void send(byte[] f) {
        if (!ready) return;
        queue.add(f);
        if (!writing) nextWrite();
    }

    private void nextWrite() {
        h.removeCallbacks(writeTimeout);
        writing = false;
        byte[] f = queue.poll();
        while (f != null && (f[3] & 0xFF) == DotProtocol.TARE && SystemClock.elapsedRealtime() - tareAt > TARE_LIFE) f = queue.poll();
        if (f == null || gatt == null || command == null) return;
        writing = true;
        command.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE);
        command.setValue(f);
        if (!gatt.writeCharacteristic(command)) queue.addFirst(f);
        h.postDelayed(writeTimeout, 250);
    }

    private final Runnable writeTimeout = new Runnable() { @Override public void run() { nextWrite(); } };

    private void receive(byte[] data) {
        for (DotProtocol.Msg m : decoder.feed(data)) {
            if (m.op == DotProtocol.WRITE) continue; // acknowledgements
            if (m.cmd == DotProtocol.WEIGHT && m.p.length >= 9) {
                if (grams) out.onWeight(m.s32(0) / 10.0, m.s16(4) / 10.0, m.u16(6), m.u8(8) == 1);
            } else if (m.cmd == DotProtocol.BATTERY && m.p.length >= 2) {
                out.onBattery(Math.min(100, m.u8(1)));
                if (m.op == DotProtocol.READ && askedAt != 0) {
                    out.onDelay(SystemClock.elapsedRealtime() - askedAt);
                    askedAt = 0;
                }
            } else if (m.cmd == DotProtocol.TIMER && m.p.length >= 1) {
                out.onTimer(m.u8(0));
            } else if (m.cmd == DotProtocol.UNIT && m.p.length >= 1) {
                grams = m.u8(0) == 0;
                if (!grams) send(DotProtocol.frame(DotProtocol.WRITE, DotProtocol.UNIT, 0));
            }
        }
    }
}
