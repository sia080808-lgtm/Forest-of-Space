package com.ridleydesk.mobile;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Size;
import android.webkit.WebResourceResponse;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** Reads the game's own gallery photos without keeping another image file. */
final class PhotoAlbum {
    static final String DIRECTORY = Environment.DIRECTORY_PICTURES + "/여백의 숲/";
    static final String RESOURCE_PATH = "/forest-album/";
    static final Uri COLLECTION = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
    private static final int LIMIT = 24;
    private final Context context;
    private final SharedPreferences preferences;
    private volatile Map<Long, Uri> listed = Collections.emptyMap();

    PhotoAlbum(Context context) {
        this.context = context;
        preferences = context.getSharedPreferences("forest-photo-album", Context.MODE_PRIVATE);
    }

    private JSONArray captions() {
        try { return new JSONArray(preferences.getString("captions", "[]")); }
        catch (Exception e) { return new JSONArray(); }
    }

    synchronized void remember(Uri uri, String caption) {
        if (caption == null || caption.isEmpty() || caption.length() > 80) return;
        try {
            long id = ContentUris.parseId(uri);
            JSONArray previous = captions();
            JSONArray next = new JSONArray().put(new JSONObject().put("id", id).put("caption", caption));
            for (int i = 0; i < previous.length() && next.length() < LIMIT; i++) {
                JSONObject entry = previous.optJSONObject(i);
                if (entry != null && entry.optLong("id") != id) next.put(entry);
            }
            preferences.edit().putString("captions", next.toString()).commit();
        } catch (Exception ignored) { /* The gallery has already saved the photo. */ }
    }

    static boolean validTag(String season, String group) {
        return season != null && season.matches("spring|summer|autumn|winter")
            && group != null && group.matches("[a-z0-9-]{1,48}");
    }

    private JSONObject pins() {
        try { return new JSONObject(preferences.getString("season-photos", "{}")); }
        catch (Exception e) { return new JSONObject(); }
    }

    synchronized boolean pin(Uri uri, String caption, String season, String group) {
        try {
            JSONObject next = pins();
            next.put(season, new JSONObject().put("id",ContentUris.parseId(uri))
                .put("caption",caption).put("season",season).put("group",group));
            return preferences.edit().putString("season-photos",next.toString()).commit();
        } catch (Exception e) { return false; }
    }

    String list() {
        Map<Long, String> captionsById = new HashMap<>();
        JSONArray saved = captions();
        for (int i = 0; i < saved.length(); i++) {
            JSONObject entry = saved.optJSONObject(i);
            if (entry != null) captionsById.put(entry.optLong("id"), entry.optString("caption"));
        }
        Map<Long, JSONObject> pinned = new HashMap<>();
        JSONObject seasonal = pins();
        for (String season : new String[] {"spring", "summer", "autumn", "winter"}) {
            JSONObject entry = seasonal.optJSONObject(season);
            if (entry != null && validTag(season, entry.optString("group")) && entry.optLong("id") > 0)
                pinned.put(entry.optLong("id"), entry);
        }
        String idColumn = MediaStore.Images.Media._ID;
        String dateColumn = MediaStore.Images.Media.DATE_ADDED;
        String filter = MediaStore.Images.Media.RELATIVE_PATH + "=? AND " +
            MediaStore.Images.Media.OWNER_PACKAGE_NAME + "=? AND " +
            MediaStore.Images.Media.MIME_TYPE + "=? AND " +
            MediaStore.Images.Media.IS_PENDING + "=0";
        String[] owned = { DIRECTORY, context.getPackageName(), "image/png" };
        Bundle query = new Bundle();
        query.putString(ContentResolver.QUERY_ARG_SQL_SELECTION, filter);
        query.putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, owned);
        query.putString(ContentResolver.QUERY_ARG_SQL_SORT_ORDER, dateColumn + " DESC, " + idColumn + " DESC");
        query.putInt(ContentResolver.QUERY_ARG_LIMIT, LIMIT);
        Map<Long, Uri> allowed = new HashMap<>();
        JSONArray photos = new JSONArray();
        ContentResolver resolver = context.getContentResolver();
        String[] fields = { idColumn, dateColumn };
        try {
            try (Cursor rows = resolver.query(COLLECTION, fields, query, null)) {
                if (rows == null) throw new IllegalStateException();
                while (photos.length() < LIMIT && rows.moveToNext()) {
                    long id = rows.getLong(0);
                    append(photos, allowed, id, rows.getLong(1), captionsById.getOrDefault(id, ""), pinned.get(id), true);
                }
            }
            // Season picks survive after they fall out of the recent window. Match the same ownership
            // and path checks before adding them to the WebView's image allowlist.
            for (Map.Entry<Long, JSONObject> pin : pinned.entrySet()) {
                long id = pin.getKey();
                if (allowed.containsKey(id)) continue;
                query.putString(ContentResolver.QUERY_ARG_SQL_SELECTION, filter + " AND " + idColumn + "=?");
                query.putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS,
                    new String[] { owned[0], owned[1], owned[2], Long.toString(id) });
                query.putInt(ContentResolver.QUERY_ARG_LIMIT, 1);
                try (Cursor rows = resolver.query(COLLECTION, fields, query, null)) {
                    if (rows != null && rows.moveToFirst())
                        append(photos, allowed, id, rows.getLong(1), "", pin.getValue(), false);
                }
            }
            listed = Collections.unmodifiableMap(allowed);
            return photos.toString();
        } catch (Exception e) {
            listed = Collections.emptyMap();
            return null;
        }
    }

    private static void append(JSONArray photos, Map<Long, Uri> allowed, long id, long date, String caption,
                               JSONObject pin, boolean recent) throws org.json.JSONException {
        JSONObject row = new JSONObject().put("id", Long.toString(id)).put("created", date * 1000).put("recent", recent);
        if (pin != null) row.put("season", pin.optString("season")).put("group", pin.optString("group"));
        row.put("caption", pin == null ? caption : pin.optString("caption", caption));
        photos.put(row);
        allowed.put(id, ContentUris.withAppendedId(COLLECTION, id));
    }

    WebResourceResponse open(String path) {
        String[] parts = path.substring(RESOURCE_PATH.length()).split("/", -1);
        if (parts.length != 2 || !parts[1].matches("[0-9]{1,19}")) return null;
        try {
            Uri uri = listed.get(Long.parseLong(parts[1]));
            if (uri == null) return null;
            ContentResolver resolver = context.getContentResolver();
            if ("photo".equals(parts[0])) {
                InputStream bytes = resolver.openInputStream(uri);
                return bytes == null ? null : new WebResourceResponse("image/png", null, bytes);
            }
            if ("thumb".equals(parts[0])) {
                Bitmap thumb = resolver.loadThumbnail(uri, new Size(288, 288), null);
                try {
                    ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                    if (thumb.compress(Bitmap.CompressFormat.JPEG, 82, bytes)) {
                        return new WebResourceResponse("image/jpeg", null, new ByteArrayInputStream(bytes.toByteArray()));
                    }
                } finally { thumb.recycle(); }
            }
        } catch (Exception ignored) { /* A photo can be deleted from the gallery while the album is open. */ }
        return null;
    }
}
