package android.content;

public class SharedPreferences{public java.util.Map<String,String> m=new java.util.HashMap<String,String>();public String getString(String k,String d){return m.containsKey(k)?m.get(k):d;}public Editor edit(){return new Editor();}public class Editor{public Editor putString(String k,String v){m.put(k,v);return this;}public Editor remove(String k){m.remove(k);return this;}public void apply(){}}}
