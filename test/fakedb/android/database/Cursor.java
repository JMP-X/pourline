package android.database;
import java.util.*;
public class Cursor {
    public static final int FIELD_TYPE_NULL = 0, FIELD_TYPE_INTEGER = 1, FIELD_TYPE_FLOAT = 2, FIELD_TYPE_STRING = 3;
    private final List<Object[]> rows; private int at = -1;
    public Cursor(List<Object[]> r) { rows = r; }
    public boolean moveToNext() { return ++at < rows.size(); }
    public String getString(int i) { Object o = rows.get(at)[i]; return o == null ? null : o.toString(); }
    public long getLong(int i) { return ((Number) rows.get(at)[i]).longValue(); }
    public double getDouble(int i) { return ((Number) rows.get(at)[i]).doubleValue(); }
    public int getType(int i) { Object o = rows.get(at)[i]; return o == null ? 0 : o instanceof Integer || o instanceof Long ? 1 : o instanceof Number ? 2 : 3; }
    public void close() { }
}
