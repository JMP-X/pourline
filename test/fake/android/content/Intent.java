package android.content;

public class Intent{String a;public java.util.Map<String,Object> x=new java.util.HashMap<String,Object>();public Intent(String a){this.a=a;}public String getAction(){return a;}public int getIntExtra(String k,int d){return x.containsKey(k)?(Integer)x.get(k):d;}@SuppressWarnings("unchecked")public <T>T getParcelableExtra(String k){return (T)x.get(k);}}
