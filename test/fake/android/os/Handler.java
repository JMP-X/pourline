package android.os;

public class Handler{public static long now;static long seq;static class T{long at,n;Runnable r;Handler h;}static java.util.TreeSet<T> q=new java.util.TreeSet<T>(new java.util.Comparator<T>(){public int compare(T a,T b){return a.at!=b.at?Long.compare(a.at,b.at):Long.compare(a.n,b.n);}});
public Handler(){}public Handler(Looper l){}public boolean post(Runnable r){return postDelayed(r,0);}public boolean postDelayed(Runnable r,long d){T t=new T();t.at=now+d;t.n=seq++;t.r=r;t.h=this;q.add(t);return true;}
public void removeCallbacks(Runnable r){java.util.Iterator<T> i=q.iterator();while(i.hasNext()){T t=i.next();if(t.r==r&&t.h==this)i.remove();}}
public static void run(long ms){long end=now+ms;while(!q.isEmpty()&&q.first().at<=end){T t=q.pollFirst();now=t.at;t.r.run();}now=end;}public static void reset(){q.clear();}}
