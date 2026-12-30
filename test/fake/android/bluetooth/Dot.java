package android.bluetooth;

/** The pretend scale. */
public class Dot{public static android.os.Handler h=new android.os.Handler();public static BluetoothDevice dev=new BluetoothDevice();public static android.content.Context ctx;public static int bond,calls,open;public static long awakeAt;public static boolean stale,slowClose,busy;public static int tares;public static int refuse;public static BluetoothGatt live;
public static boolean awake(){return android.os.Handler.now>=awakeAt&&open==0;}
public static void setBond(int n){int o=bond;bond=n;android.content.Intent i=new android.content.Intent("b");i.x.put("d",dev);i.x.put("n",n);i.x.put("p",o);ctx.r.onReceive(ctx,i);}
public static void reset(android.content.Context c){ctx=c;bond=12;calls=open=refuse=0;awakeAt=0;stale=slowClose=busy=false;tares=0;live=null;}}
