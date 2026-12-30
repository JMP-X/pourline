package android.content;

public class Context{public static final int MODE_PRIVATE=0;public static final String BLUETOOTH_SERVICE="b";public SharedPreferences p=new SharedPreferences();public BroadcastReceiver r;public Context getApplicationContext(){return this;}public SharedPreferences getSharedPreferences(String n,int m){return p;}public Object getSystemService(String s){return new android.bluetooth.BluetoothManager();}public Intent registerReceiver(BroadcastReceiver r,IntentFilter f){this.r=r;return null;}public void unregisterReceiver(BroadcastReceiver r){}}
