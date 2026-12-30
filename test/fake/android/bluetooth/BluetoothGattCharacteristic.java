package android.bluetooth;

public class BluetoothGattCharacteristic{public static final int PROPERTY_NOTIFY=16,WRITE_TYPE_NO_RESPONSE=1;byte[] v;public byte[] getValue(){return v;}public boolean setValue(byte[] b){v=b;return true;}public void setWriteType(int t){}public int getProperties(){return 16;}public BluetoothGattDescriptor getDescriptor(java.util.UUID u){return new BluetoothGattDescriptor();}}
