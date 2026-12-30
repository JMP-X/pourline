package android.bluetooth;

public class BluetoothGatt{public static final int GATT_SUCCESS=0,CONNECTION_PRIORITY_HIGH=1;final BluetoothGattCallback cb;boolean up,closed;BluetoothGatt(BluetoothGattCallback c){cb=c;Dot.calls++;Dot.h.postDelayed(new Runnable(){public void run(){if(closed||up)return;if(!Dot.awake())return;if(Dot.refuse>0){Dot.refuse--;cb.onConnectionStateChange(BluetoothGatt.this,133,0);return;}up=true;Dot.open++;Dot.live=BluetoothGatt.this;cb.onConnectionStateChange(BluetoothGatt.this,0,2);}},300);}
void later(Runnable r){Dot.h.postDelayed(r,80);}
public void drop(){if(up){up=false;Dot.open--;cb.onConnectionStateChange(this,8,0);}}
public void disconnect(){if(up){up=false;Dot.open--;}}public void close(){closed=true;}public boolean requestConnectionPriority(int p){return true;}
public boolean requestMtu(int m){later(new Runnable(){public void run(){if(up)cb.onMtuChanged(BluetoothGatt.this,247,0);}});return true;}
public boolean discoverServices(){later(new Runnable(){public void run(){if(up)cb.onServicesDiscovered(BluetoothGatt.this,0);}});return true;}
public BluetoothGattService getService(java.util.UUID u){return new BluetoothGattService();}public boolean setCharacteristicNotification(BluetoothGattCharacteristic c,boolean b){return true;}
public boolean writeDescriptor(final BluetoothGattDescriptor d){later(new Runnable(){public void run(){if(!up)return;cb.onDescriptorWrite(BluetoothGatt.this,d,Dot.stale?5:0);if(!Dot.stale)tick();}});return true;}
void tick(){Dot.h.postDelayed(new Runnable(){public void run(){if(!up)return;BluetoothGattCharacteristic c=new BluetoothGattCharacteristic();c.v=new byte[]{(byte)0xA5,0x5A,1,1,0,9,0,0,1,6,0,0,0,0,0,0,0};cb.onCharacteristicChanged(BluetoothGatt.this,c);tick();}},100);}
public boolean writeCharacteristic(final BluetoothGattCharacteristic c){final byte[] f=c.v;if(Dot.busy)return false;if(f[3]==0x0D)Dot.tares++;later(new Runnable(){public void run(){if(!up)return;cb.onCharacteristicWrite(BluetoothGatt.this,c,0);if(f[2]==2&&f[3]==5){BluetoothGattCharacteristic r=new BluetoothGattCharacteristic();r.v=new byte[]{(byte)0xA5,0x5A,2,5,0,2,3,100,0,0};cb.onCharacteristicChanged(BluetoothGatt.this,r);}}});return true;}}
