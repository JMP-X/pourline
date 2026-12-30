package android.bluetooth;

public class BluetoothDevice{public static final String ACTION_BOND_STATE_CHANGED="b",EXTRA_DEVICE="d",EXTRA_BOND_STATE="n",EXTRA_PREVIOUS_BOND_STATE="p";public static final int BOND_NONE=10,BOND_BONDING=11,BOND_BONDED=12,TRANSPORT_LE=2;
public String getAddress(){return "AA";}public String getName(){return "TIMEMORE_Dot";}public int getBondState(){return Dot.bond;}public boolean removeBond(){Dot.bond=10;Dot.stale=false;return true;}public boolean createBond(){Dot.bond=11;Dot.h.postDelayed(new Runnable(){public void run(){Dot.setBond(12);}},3000);return true;}
public BluetoothGatt connectGatt(android.content.Context c,boolean a,BluetoothGattCallback cb,int t){return new BluetoothGatt(cb);}}
