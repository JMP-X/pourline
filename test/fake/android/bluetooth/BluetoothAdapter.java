package android.bluetooth;

public class BluetoothAdapter{public static BluetoothAdapter A=new BluetoothAdapter();public static final String ACTION_STATE_CHANGED="s",EXTRA_STATE="e";public static final int STATE_OFF=10,STATE_ON=12,STATE_TURNING_OFF=13;public boolean isEnabled(){return true;}public BluetoothDevice getRemoteDevice(String a){return Dot.dev;}public android.bluetooth.le.BluetoothLeScanner getBluetoothLeScanner(){return new android.bluetooth.le.BluetoothLeScanner();}}
