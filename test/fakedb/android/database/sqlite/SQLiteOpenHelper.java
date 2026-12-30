package android.database.sqlite;
import java.sql.*;
public abstract class SQLiteOpenHelper {
    public static String dir; private SQLiteDatabase d; private final String name; private final int v;
    public SQLiteOpenHelper(android.content.Context c, String n, Object f, int version, android.database.DatabaseErrorHandler h) { name = n; v = version; }
    public void onConfigure(SQLiteDatabase d) { } public abstract void onCreate(SQLiteDatabase d); public abstract void onUpgrade(SQLiteDatabase d, int a, int b);
    public synchronized SQLiteDatabase getWritableDatabase() { if (d != null) return d; try { SQLiteDatabase x = new SQLiteDatabase(DriverManager.getConnection("jdbc:sqlite:" + dir + "/" + name)); onConfigure(x); android.database.Cursor q = x.rawQuery("PRAGMA user_version", null); q.moveToNext(); long now = q.getLong(0); q.close(); if (now == 0) onCreate(x); else if (now < v) onUpgrade(x, (int) now, v); if (now != v) x.execSQL("PRAGMA user_version = " + v); d = x; return d; } catch (SQLException e) { throw SQLiteDatabase.w(e); } }
}
