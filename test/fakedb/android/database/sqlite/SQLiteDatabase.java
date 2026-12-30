package android.database.sqlite;
import android.database.Cursor; import java.sql.*; import java.util.*;
/** Android's SQLite calls, on top of a real SQLite file. */
public class SQLiteDatabase {
    final Connection c; private boolean ok;
    SQLiteDatabase(Connection c) { this.c = c; }
    static RuntimeException w(Exception e) { return new RuntimeException(e.getMessage()); }
    public void setForeignKeyConstraintsEnabled(boolean b) { execSQL("PRAGMA foreign_keys = " + (b ? "ON" : "OFF")); }
    public void execSQL(String s) { try { Statement t = c.createStatement(); t.execute(s); t.close(); } catch (SQLException e) { throw w(e); } }
    public void execSQL(String s, Object[] a) { try { PreparedStatement p = c.prepareStatement(s); for (int i = 0; i < a.length; i++) p.setObject(i + 1, a[i]); p.executeUpdate(); p.close(); } catch (SQLException e) { throw w(e); } }
    public Cursor rawQuery(String s, String[] a) { try { PreparedStatement p = c.prepareStatement(s); if (a != null) for (int i = 0; i < a.length; i++) p.setString(i + 1, a[i]); ResultSet r = p.executeQuery(); int n = r.getMetaData().getColumnCount(); List<Object[]> l = new ArrayList<Object[]>(); while (r.next()) { Object[] o = new Object[n]; for (int i = 0; i < n; i++) o[i] = r.getObject(i + 1); l.add(o); } p.close(); return new Cursor(l); } catch (SQLException e) { throw w(e); } }
    public void beginTransaction() { ok = false; try { c.setAutoCommit(false); } catch (SQLException e) { throw w(e); } }
    public void setTransactionSuccessful() { ok = true; }
    public void endTransaction() { try { if (ok) c.commit(); else c.rollback(); c.setAutoCommit(true); } catch (SQLException e) { throw w(e); } }
}
