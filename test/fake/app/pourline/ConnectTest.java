package app.pourline;

import android.bluetooth.Dot;import android.os.Handler;import java.util.*;
public class ConnectTest implements DotScale.Listener{List<String> log=new ArrayList<String>();String st="",msg="";int w,found;long delay=-1;
public void onState(String s,String m){st=s;msg=m==null?"":m;log.add(Handler.now-t0+" "+s+(m==null?"":": "+m));}public void onFound(String a,String n,int r){found++;}public void onWeight(double g,double f,int s,boolean o){w++;}public void onBattery(int p){}public void onDelay(long m){delay=m;}public void onTimer(int s){}
static void radio(ConnectTest t,int s){android.content.Intent i=new android.content.Intent(android.bluetooth.BluetoothAdapter.ACTION_STATE_CHANGED);i.x.put(android.bluetooth.BluetoothAdapter.EXTRA_STATE,s);t.c.r.onReceive(t.c,i);}
static long t0;DotScale d;android.content.Context c;
ConnectTest(String name){Handler.reset();t0=Handler.now;c=new android.content.Context();Dot.reset(c);c.p.m.put("address","AA");d=new DotScale(c,this);System.out.println("- "+name);}
static void ok(boolean b,ConnectTest t){if(!b){System.out.println(t.log);throw new AssertionError(t.st+" / "+t.msg);}}
public static void main(String[] a){ConnectTest t;
t=new ConnectTest("awake and paired");t.d.connect("AA");Handler.run(2000);ok(t.st.equals("connected")&&t.w>3&&Dot.calls==1,t);Handler.run(2000);ok(t.delay>=0&&t.delay<500,t);
t=new ConnectTest("asleep, woken after 15 s");Dot.awakeAt=Handler.now+15000;t.d.connect("AA");Handler.run(7000);ok(t.st.equals("connecting")&&t.msg.contains("asleep")&&Dot.calls==0,t);Handler.run(10000);ok(t.st.equals("connected"),t);
t=new ConnectTest("held by another phone the whole time");Dot.open=1;t.d.connect("AA");Handler.run(60000);ok(t.st.equals("waiting")&&t.msg.contains("another phone"),t);Dot.open=0;Handler.run(2000);ok(t.st.equals("connected"),t);
t=new ConnectTest("first two calls refused (133)");Dot.refuse=2;t.d.connect("AA");Handler.run(8000);ok(t.st.equals("connected"),t);
t=new ConnectTest("always refused");Dot.refuse=99;t.d.connect("AA");Handler.run(40000);ok(t.st.equals("error")&&t.msg.contains("133"),t);
t=new ConnectTest("saved pairing rejected, then paired again");Dot.stale=true;t.d.connect("AA");Handler.run(40000);ok(t.st.equals("error")&&t.msg.contains("pair it again"),t);ok(t.d.forget()&&t.d.lastAddress()==null,t);t.d.scan();Handler.run(1000);ok(t.found>0,t);t.d.connect("AA");Handler.run(1000);ok(t.st.equals("pairing"),t);Handler.run(5000);ok(t.st.equals("connected"),t);
t=new ConnectTest("link lost, comes back");t.d.connect("AA");Handler.run(2000);Dot.live.drop();Handler.run(200);ok(t.st.equals("reconnecting"),t);Handler.run(4000);ok(t.st.equals("connected"),t);
t=new ConnectTest("cancel while looking");Dot.awakeAt=Handler.now+5000;t.d.connect("AA");Handler.run(1000);t.d.disconnect();Handler.run(60000);ok(t.st.equals("idle")&&Dot.calls==0,t);
t=new ConnectTest("app reopened while connected");t.d.connect("AA");Handler.run(2000);t.d.release();ConnectTest u=t;t.d=new DotScale(t.c,t);t.d.connect("AA");Handler.run(3000);ok(t.st.equals("connected")&&Dot.open==1,t);
t=new ConnectTest("asleep for 10 hours, then woken");t.d.connect("AA");Handler.run(2000);Dot.awakeAt=Handler.now+36000000;Dot.live.drop();Handler.run(200000);ok(t.st.equals("waiting"),t);int n=t.log.size();Handler.run(35700000);ok(t.st.equals("waiting")&&t.log.size()==n,t);Handler.run(110000);ok(t.st.equals("connected"),t);
t=new ConnectTest("waiting stops off screen and resumes");Dot.awakeAt=Handler.now+100000;t.d.connect("AA");Handler.run(60000);ok(t.st.equals("waiting"),t);t.d.setVisible(false);int k=Dot.calls;Handler.run(600000);ok(Dot.calls==k&&Dot.open==0&&t.st.equals("waiting"),t);t.d.setVisible(true);Handler.run(3000);ok(t.st.equals("connected"),t);
t=new ConnectTest("stop waiting");Dot.awakeAt=Handler.now+100000;t.d.connect("AA");Handler.run(60000);t.d.disconnect();k=Dot.calls;Handler.run(600000);ok(t.st.equals("idle")&&Dot.calls==k,t);
t=new ConnectTest("wakes but keeps refusing");Dot.awakeAt=Handler.now+100000;t.d.connect("AA");Handler.run(60000);Dot.refuse=99;Handler.run(120000);ok(t.st.equals("error")&&t.msg.contains("133"),t);
t=new ConnectTest("Bluetooth off and on while waiting");Dot.awakeAt=Handler.now+100000;t.d.connect("AA");Handler.run(60000);radio(t,13);ok(t.st.equals("off"),t);Handler.run(100000);ok(t.st.equals("off"),t);radio(t,12);Handler.run(3000);ok(t.st.equals("connected"),t);
t=new ConnectTest("tare goes out at once, and never late");t.d.connect("AA");Handler.run(2000);t.d.tare();Handler.run(300);ok(Dot.tares==1,t);Dot.busy=true;t.d.tare();Handler.run(1000);Dot.busy=false;Handler.run(1000);ok(Dot.tares==2,t);Dot.busy=true;t.d.tare();Handler.run(5000);Dot.busy=false;Handler.run(3000);ok(Dot.tares==2&&t.st.equals("connected"),t);t.d.tare();Handler.run(300);ok(Dot.tares==3,t);
System.out.println("connection tests passed");}}
