package android.bluetooth.le;

import android.bluetooth.Dot;public class BluetoothLeScanner{static boolean on;public void startScan(java.util.List<ScanFilter> f,ScanSettings s,final ScanCallback cb){on=true;tick(cb);}static void tick(final ScanCallback cb){Dot.h.postDelayed(new Runnable(){public void run(){if(!on)return;if(Dot.awake())cb.onScanResult(1,new ScanResult());tick(cb);}},200);}public void stopScan(ScanCallback c){on=false;}}
