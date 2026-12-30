package app.pourline;

import android.content.Context;
import android.database.Cursor;
import android.database.DatabaseErrorHandler;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The app's SQLite database. The page keeps a working copy and sends only what changed; each batch is one transaction. */
final class Store extends SQLiteOpenHelper {
    static final String FILE = "pourline.db";
    private static final int VERSION = 3;

    // Page field, column. Order matters only for reading back.
    private static final String[][] RECIPE = {{"name", "name"}, {"dose", "dose_g"}, {"ratio", "ratio"}, {"ice", "ice_pct"}, {"temp", "temp_c"}, {"end", "end_s"},
        {"kind", "kind"}, {"steep", "steep_s"}, {"whisk", "whisk_s"}, {"early", "early_g"}, {"milk", "milk_g"}, {"adds", "adds_json"}};
    private static final String[][] GRINDER = {{"name", "name"}, {"min", "finest"}, {"max", "coarsest"}, {"step", "click"}};
    private static final String[][] BEAN = {{"name", "name"}, {"roaster", "roaster"}, {"roast", "roast"}, {"date", "roasted_on"}, {"notes", "notes"}, {"bag", "bag_g"}, {"left", "left_g"}};
    private static final String[][] BREW = {{"name", "name"}, {"dose", "dose_g"}, {"ice", "ice_g"}, {"temp", "temp_c"}, {"time", "time_s"}, {"water", "water_g"},
        {"rate", "rating"}, {"note", "note"}, {"bean", "bean_name"}, {"grind", "grind_text"}, {"beanId", "bean_id"}, {"grinderId", "grinder_id"}, {"setting", "setting"},
        {"recipe", "recipe_json"}, {"marks", "targets_json"}, {"curve", "curve_json"}};

    /** Android's own handler deletes a damaged database. Keep the file and let load() report the problem instead. */
    private static final DatabaseErrorHandler KEEP = new DatabaseErrorHandler() {
        @Override public void onCorruption(SQLiteDatabase d) { }
    };

    Store(Context c) { super(c, FILE, null, VERSION, KEEP); }

    @Override public void onConfigure(SQLiteDatabase d) { d.setForeignKeyConstraintsEnabled(true); }

    @Override public void onCreate(SQLiteDatabase d) {
        d.execSQL("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)");
        d.execSQL("CREATE TABLE recipes (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, dose_g REAL, ratio REAL, ice_pct REAL, temp_c REAL, end_s INTEGER,"
            + " kind TEXT, steep_s INTEGER, whisk_s INTEGER, early_g REAL, milk_g REAL, adds_json TEXT)");
        d.execSQL("CREATE TABLE pours (recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE, pos INTEGER, name TEXT, start_s INTEGER, share_pct REAL, PRIMARY KEY (recipe_id, pos))");
        d.execSQL("CREATE TABLE grinders (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, finest REAL, coarsest REAL, click REAL)");
        d.execSQL("CREATE TABLE beans (id TEXT PRIMARY KEY, pos INTEGER, name TEXT, roaster TEXT, roast TEXT, roasted_on TEXT, notes TEXT, bag_g REAL, left_g REAL)");
        d.execSQL("CREATE TABLE grind_settings (bean_id TEXT NOT NULL REFERENCES beans(id) ON DELETE CASCADE, pos INTEGER, grinder_id TEXT, recipe_id TEXT, setting REAL, note TEXT, PRIMARY KEY (bean_id, pos))");
        d.execSQL("CREATE TABLE brews (id TEXT PRIMARY KEY, name TEXT, dose_g REAL, ice_g REAL, temp_c REAL, time_s INTEGER, water_g REAL, rating INTEGER, note TEXT, bean_name TEXT, grind_text TEXT,"
            + " bean_id TEXT, grinder_id TEXT, setting REAL, recipe_json TEXT, targets_json TEXT, curve_json TEXT)");
    }

    @Override public void onUpgrade(SQLiteDatabase d, int from, int to) {
        if (from < 2) // What a recipe is for, and the steps only some of them have
            for (String c : new String[]{"kind TEXT", "steep_s INTEGER", "whisk_s INTEGER", "early_g REAL", "milk_g REAL"}) d.execSQL("ALTER TABLE recipes ADD COLUMN " + c);
        if (from < 3) d.execSQL("ALTER TABLE recipes ADD COLUMN adds_json TEXT"); // Steps added to a recipe, such as a sweetener
    }

    // ---- reading ----

    /** Everything as one JSON object, or {"fresh":true} before the first save. */
    String load() {
        try {
            SQLiteDatabase d = getWritableDatabase();
            JSONObject o = new JSONObject(), settings = new JSONObject();
            Cursor c = d.rawQuery("SELECT key, value FROM settings", null);
            try { while (c.moveToNext()) settings.put(c.getString(0), c.getString(1)); } finally { c.close(); }
            if (settings.length() == 0) return "{\"fresh\":true}";
            o.put("settings", settings);
            JSONArray recipes = rows(d, "recipes", RECIPE, "pos"), beans = rows(d, "beans", BEAN, "pos");
            children(d, recipes, "pours", "SELECT name, start_s, share_pct FROM pours WHERE recipe_id = ? ORDER BY pos", new String[]{"n", "at", "to"});
            children(d, beans, "refs", "SELECT grinder_id, recipe_id, setting, note FROM grind_settings WHERE bean_id = ? ORDER BY pos", new String[]{"g", "r", "s", "n"});
            o.put("recipes", recipes).put("beans", beans).put("grinders", rows(d, "grinders", GRINDER, "pos"));
            o.put("brews", rows(d, "brews", BREW, "CAST(id AS INTEGER) DESC"));
            return o.toString();
        } catch (JSONException e) { return error(e); } catch (RuntimeException e) { return error(e); }
    }

    private static String error(Exception e) {
        try { return new JSONObject().put("error", String.valueOf(e.getMessage())).toString(); } catch (JSONException x) { return "{\"error\":\"\"}"; }
    }

    private static JSONArray rows(SQLiteDatabase d, String table, String[][] cols, String order) throws JSONException {
        StringBuilder q = new StringBuilder("SELECT id");
        for (String[] k : cols) q.append(", ").append(k[1]);
        JSONArray a = new JSONArray();
        Cursor c = d.rawQuery(q + " FROM " + table + " ORDER BY " + order, null);
        try {
            while (c.moveToNext()) {
                JSONObject o = new JSONObject().put("id", c.getString(0));
                for (int i = 0; i < cols.length; i++) value(o, cols[i][0], c, i + 1);
                a.put(o);
            }
        } finally { c.close(); }
        return a;
    }

    private static void children(SQLiteDatabase d, JSONArray parents, String field, String sql, String[] names) throws JSONException {
        for (int p = 0; p < parents.length(); p++) {
            JSONArray a = new JSONArray();
            Cursor c = d.rawQuery(sql, new String[]{parents.getJSONObject(p).getString("id")});
            try {
                while (c.moveToNext()) {
                    JSONObject o = new JSONObject();
                    for (int i = 0; i < names.length; i++) value(o, names[i], c, i);
                    a.put(o);
                }
            } finally { c.close(); }
            parents.getJSONObject(p).put(field, a);
        }
    }

    private static void value(JSONObject o, String name, Cursor c, int i) throws JSONException {
        switch (c.getType(i)) {
            case Cursor.FIELD_TYPE_NULL: o.put(name, JSONObject.NULL); break;
            case Cursor.FIELD_TYPE_INTEGER: o.put(name, c.getLong(i)); break;
            case Cursor.FIELD_TYPE_FLOAT: o.put(name, c.getDouble(i)); break;
            default: o.put(name, c.getString(i));
        }
    }

    // ---- writing ----

    /** Applies a JSON array of changes, all or nothing. Returns an empty string, or what went wrong. */
    String write(String json) {
        try {
            JSONArray ops = new JSONArray(json);
            SQLiteDatabase d = getWritableDatabase();
            d.beginTransaction();
            try {
                for (int i = 0; i < ops.length(); i++) apply(d, ops.getJSONObject(i));
                d.setTransactionSuccessful();
            } finally { d.endTransaction(); }
            return "";
        } catch (JSONException e) { return "bad data: " + e.getMessage(); } catch (RuntimeException e) { return String.valueOf(e.getMessage()); }
    }

    private static void apply(SQLiteDatabase d, JSONObject op) throws JSONException {
        String what = op.getString("op");
        if (what.equals("set")) {
            d.execSQL("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", new Object[]{op.getString("key"), op.getString("value")});
            return;
        }
        String kind = op.getString("kind");
        String[][] cols = kind.equals("recipes") ? RECIPE : kind.equals("beans") ? BEAN : kind.equals("grinders") ? GRINDER : kind.equals("brews") ? BREW : null;
        if (cols == null) throw new JSONException("unknown kind " + kind); // also keeps the table name below to these four
        if (what.equals("del")) { d.execSQL("DELETE FROM " + kind + " WHERE id = ?", new Object[]{op.getString("id")}); return; }
        if (!what.equals("put")) throw new JSONException("unknown op " + what);

        JSONObject x = op.getJSONObject("item");
        String id = x.getString("id");
        d.execSQL("INSERT OR IGNORE INTO " + kind + " (id) VALUES (?)", new Object[]{id});
        for (String[] k : cols) // a field that is not sent stays as it is, so a long curve is written only once
            if (x.has(k[0])) d.execSQL("UPDATE " + kind + " SET " + k[1] + " = ? WHERE id = ?", new Object[]{plain(x, k[0]), id});
        if (cols != BREW) d.execSQL("UPDATE " + kind + " SET pos = ? WHERE id = ?", new Object[]{op.getInt("pos"), id});
        if (cols == RECIPE) {
            d.execSQL("DELETE FROM pours WHERE recipe_id = ?", new Object[]{id});
            JSONArray p = x.getJSONArray("pours");
            for (int i = 0; i < p.length(); i++) {
                JSONObject q = p.getJSONObject(i);
                d.execSQL("INSERT INTO pours (recipe_id, pos, name, start_s, share_pct) VALUES (?, ?, ?, ?, ?)", new Object[]{id, i, plain(q, "n"), plain(q, "at"), plain(q, "to")});
            }
        } else if (cols == BEAN) {
            d.execSQL("DELETE FROM grind_settings WHERE bean_id = ?", new Object[]{id});
            JSONArray r = x.getJSONArray("refs");
            for (int i = 0; i < r.length(); i++) {
                JSONObject q = r.getJSONObject(i);
                d.execSQL("INSERT INTO grind_settings (bean_id, pos, grinder_id, recipe_id, setting, note) VALUES (?, ?, ?, ?, ?, ?)",
                    new Object[]{id, i, plain(q, "g"), plain(q, "r"), plain(q, "s"), plain(q, "n")});
            }
        }
    }

    private static Object plain(JSONObject o, String k) throws JSONException {
        if (o.isNull(k)) return null;
        Object v = o.get(k);
        return v instanceof Number || v instanceof String ? v : v.toString();
    }
}
