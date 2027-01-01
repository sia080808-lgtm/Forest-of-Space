package com.ridleydesk.mobile;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.AtomicFile;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.widget.FrameLayout;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;

/** Offline Android shell. The bridge is reachable only by bundled assets. */
public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final int EXPORT = 40, IMPORT = 41;
    private static final int MAX_BYTES = 16 * 1024 * 1024;
    private WebView web;
    private AtomicFile state;
    private PhotoAlbum photoAlbum;
    private String pendingExport;
    private boolean loaded, foreground;
    private static long lastCheckpointArchive = 0;
    private final Object session = new Object();
    static final ForestSaveQueue SAVE_QUEUE = new ForestSaveQueue(Executors.newSingleThreadExecutor());
    // No lambdas: the APK must run even when built with a dexer that does not desugar invokedynamic (0.6.12 crash).
    private static final java.io.FilenameFilter JSON_FILES = new java.io.FilenameFilter() { @Override public boolean accept(File d, String name) { return name.endsWith(".json"); } };
    private static final java.util.Comparator<File> NEWEST_FIRST = new java.util.Comparator<File>() { @Override public int compare(File x, File y) { return Long.compare(y.lastModified(), x.lastModified()); } };

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        state = new AtomicFile(new File(getFilesDir(), "forest-of-space.json"));
        photoAlbum = new PhotoAlbum(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#F7F4EC"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.addJavascriptInterface(new LocalBridge(), "RidleyNative");
        web.setWebViewClient(new WebViewClient() {
            // 1.3.179: the wallpaper's forest runs in the same WebView renderer as this view. If the system reclaims that
            // renderer, an unhandled loss ends the whole app process, the wallpaper with it. Start over with a fresh view instead.
            @Override public boolean onRenderProcessGone(WebView w, android.webkit.RenderProcessGoneDetail detail) {
                loaded = false;
                if (foreground) recreate(); else finish();
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!"https".equals(u.getScheme()) || !"appassets.androidplatform.net".equals(u.getHost())) return empty();
                String path = u.getPath();
                if (path == null || path.contains("..")) return empty();
                if (path.startsWith(PhotoAlbum.RESOURCE_PATH)) {
                    WebResourceResponse photo = photoAlbum.open(path);
                    return photo == null ? empty() : photo;
                }
                if (path.equals("/")) path = "/index.html";
                String mime = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : path.endsWith(".png") ? "image/png" : path.endsWith(".webp") ? "image/webp" : path.endsWith(".jpg") ? "image/jpeg" : path.endsWith(".woff2") ? "font/woff2" : path.endsWith(".ttf") ? "font/ttf" : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".ogg") ? "audio/ogg" : path.endsWith(".wav") ? "audio/wav" : path.endsWith(".json") ? "application/json" : "text/html";
                try { return new WebResourceResponse(mime, "UTF-8", getAssets().open("web" + path)); }
                catch (Exception e) { return empty(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { return true; }
            @Override public void onPageFinished(WebView w, String url) {
                loaded = true;
                web.evaluateJavascript(foreground ? "window.RidleyApp && RidleyApp.nativeResume()" : "window.RidleyApp && RidleyApp.nativePause()", null);
            }
        });
        FrameLayout root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                // Android 15 draws edge-to-edge: keep all app controls clear of system bars/keyboard.
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
                float density = getResources().getDisplayMetrics().density;
                insetTop = insets.getSystemWindowInsetTop() / density; insetLeft = insets.getSystemWindowInsetLeft() / density;
                return insets.consumeSystemWindowInsets();
            }
        });
        if (entryPending()) veil();
        long wait = settleWait();      // 1.3.189: let the wallpaper finish leaning in before this page starts loading on the same thread
        if (wait > 0) ui.postDelayed(openPage, wait); else web.loadUrl(ORIGIN);
        if (saved != null) pendingExport = saved.getString("pendingExport");
    }
    private WebResourceResponse empty() { return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0])); }
    /** 1.3.175 wallpaper: a read of the save that changes nothing on disk. It shares the save lock, so it never lands inside a write. */
    static String readSavedForWallpaper(android.content.Context context) {
        synchronized (SAVE_QUEUE) {
            if (SAVE_QUEUE.snapshot() != null) return SAVE_QUEUE.snapshot();
            File base = new File(context.getFilesDir(), "forest-of-space.json");
            File source = base.exists() ? base : new File(base.getPath() + ".bak");
            if (!source.exists() || source.length() > MAX_BYTES) return "";
            FileInputStream in = null;
            try {
                in = new FileInputStream(source);
                ByteArrayOutputStream out = new ByteArrayOutputStream((int) source.length());
                byte[] buffer = new byte[65536];
                for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
                return new String(out.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception e) { return ""; }
            finally { if (in != null) { try { in.close(); } catch (Exception ignored) { } } }
        }
    }
    static boolean publishWallpaper(android.content.Context context, Object surface, String stamp, String json) {
        // At most three UTF-8 bytes per UTF-16 code unit. Avoid encoding the entire
        // snapshot on the bridge thread unless it could actually exceed the limit.
        if (json == null || json.length() > MAX_BYTES ||
            (json.length() > MAX_BYTES / 3 && json.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES)) return false;
        final AtomicFile file = new AtomicFile(new File(context.getFilesDir(), "forest-of-space.json"));
        return SAVE_QUEUE.publish(surface, stamp, json, new ForestSaveQueue.Writer() {
            @Override public boolean write(String value) { return writeState(file, value); }
        });
    }
    /** 1.3.177 wallpaper framing: a small device preference (where the wallpaper looks, how wide, whom it follows). Not part of the save. */
    private static final String WALLPAPER_PREFS = "forest-wallpaper";
    static String wallpaperView(android.content.Context context) {
        try { return context.getSharedPreferences(WALLPAPER_PREFS, MODE_PRIVATE).getString("view", ""); }
        catch (Exception e) { return ""; }
    }
    /** 1.3.177: the framing the wallpaper showed when two fingers opened the app. Same process, so a short-lived field is enough;
     *  the launcher intent of a running app is not redelivered, so extras would be lost. It goes stale after a few seconds. */
    private static String entryView;
    private static long entryAt;
    private static final long ENTRY_FRESH_MS = 5000;
    static synchronized void offerEntryView(String json) { entryView = json; entryAt = android.os.SystemClock.elapsedRealtime(); }
    static synchronized void discardEntryView() { entryView = null; }
    /** Taken once. It counts while the window is still waiting for it, or for a few seconds after the fingers spread. */
    static synchronized String takeEntryView(boolean waiting) {
        String v = entryView; entryView = null;
        return v != null && (waiting || android.os.SystemClock.elapsedRealtime() - entryAt < ENTRY_FRESH_MS) ? v : "";
    }
    static synchronized boolean entryPending() { return entryView != null && android.os.SystemClock.elapsedRealtime() - entryAt < ENTRY_FRESH_MS; }
    static synchronized long entryAge() { return android.os.SystemClock.elapsedRealtime() - entryAt; }

    /* 1.3.182 (user: "줌인 모션하면 어떠한 중간 이미지 같은 거 없어, 끊김 없이 게임내 딱 그 화면으로"): while the app gets
       ready, its window is see-through and shows the wallpaper, which is still showing the forest the fingers spread on.
       When the page has put the same view in place it calls entryShown(), and the app fades in over it.
       The veil always comes off: on that call, after a short wait, or when the activity leaves the screen. */
    private static final int PAPER_COLOR = Color.parseColor("#F7F4EC");
    private static final long DIVE_MS = 300, VEIL_WARM_MS = 2500, VEIL_COLD_MS = 8000, REVEAL_MS = 220;
    private final android.os.Handler ui = new android.os.Handler(android.os.Looper.getMainLooper());
    /* 1.3.189 (user: "바탕화면 줌인해서 들어갈 때도 렉"): the wallpaper's page and this page run on the one renderer thread.
       The app used to start its work (loading the page, or reading the handed-over forest and drawing it) the moment the
       fingers spread, which is exactly while the wallpaper is leaning in (wallpaper.js: 260 ms, then one still frame 150 ms later).
       That work is heavy and held the lean-in up half way. It now waits until the wallpaper has come to rest. */
    private static final long SETTLE_MS = 440;
    private long settleWait() { return entryPending() ? Math.max(0, SETTLE_MS - entryAge()) : 0; }
    private final Runnable openPage = new Runnable() { @Override public void run() { if (web != null) web.loadUrl(ORIGIN); } };
    private final Runnable resumePage = new Runnable() { @Override public void run() { if (web != null && loaded && foreground) web.evaluateJavascript("window.RidleyApp && RidleyApp.nativeResume()", null); } };
    private volatile boolean veiled;
    private boolean showingWallpaper;
    private float insetTop, insetLeft;
    private final Runnable unveilLate = new Runnable() { @Override public void run() { unveil(false); } };
    private final Runnable unveilSoft = new Runnable() { @Override public void run() { unveil(true); } };
    private final Runnable solid = new Runnable() { @Override public void run() { if (!veiled) window(false); } };
    private void updateWallpaperCoverage() {
        ForestWallpaperService.gameCoversWallpaper(foreground && hasWindowFocus() && !showingWallpaper);
    }
    private void window(boolean seeThrough) {
        try {
            android.view.Window w = getWindow();
            if (seeThrough) w.addFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WALLPAPER);
            else w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WALLPAPER);
            w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(seeThrough ? Color.TRANSPARENT : PAPER_COLOR));
            w.setStatusBarColor(seeThrough ? Color.TRANSPARENT : PAPER_COLOR);
            w.setNavigationBarColor(seeThrough ? Color.TRANSPARENT : PAPER_COLOR);
        } catch (Throwable ignored) { }
        showingWallpaper = seeThrough;
        updateWallpaperCoverage();
    }
    private void veil() {
        if (veiled || web == null) return;
        veiled = true;
        ui.removeCallbacks(solid);
        web.animate().cancel();
        web.setAlpha(0f);
        window(true);
        ForestWallpaperService.confirmGameEntry();
        ui.removeCallbacks(unveilLate);
        ui.postDelayed(unveilLate, loaded ? VEIL_WARM_MS : VEIL_COLD_MS);
    }
    private void unveil(boolean soft) {
        ui.removeCallbacks(unveilLate);
        ui.removeCallbacks(unveilSoft);
        if (!veiled) return;
        veiled = false;
        if (web == null) return;
        web.animate().cancel();
        if (loaded) web.evaluateJavascript("window.RidleyApp && RidleyApp.entryRevealed && RidleyApp.entryRevealed()", null);
        if (!soft) { web.setAlpha(1f); window(false); return; }
        web.animate().alpha(1f).setDuration(REVEAL_MS).start();
        ui.postDelayed(solid, REVEAL_MS + 60);
    }
    private void js(final String code) { runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(code, null); } }); }
    private void message(String text) { js("window.RidleyApp && RidleyApp.notice(" + JSONObject.quote(text) + ")"); }

    private static boolean writeState(AtomicFile state, String json) {
        FileOutputStream out = null;
        try {
            byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_BYTES || new JSONObject(json).optInt("schema") != 1) return false;
            long now = System.currentTimeMillis();
            if (now - lastCheckpointArchive >= 60000 && state.getBaseFile().exists()) {
                if (!writeArchive(state.getBaseFile().getParentFile(), new String(state.readFully(), StandardCharsets.UTF_8))) return false;
                lastCheckpointArchive = now;
            }
            out = state.startWrite(); out.write(bytes); state.finishWrite(out); return true;
        } catch (Exception e) { if (out != null) state.failWrite(out); return false; }
    }
    private static boolean writeBackup(AtomicFile backup, String json) {
        FileOutputStream out = null;
        try {
            byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_BYTES || new JSONObject(json).optInt("schema") != 1) return false;
            out = backup.startWrite(); out.write(bytes); backup.finishWrite(out);
            return true;
        } catch (Exception e) { if (out != null) backup.failWrite(out); return false; }
    }
    private static File archiveFolder(File filesDir, String json) {
        int slot = 0;
        try {
            JSONObject book = new JSONObject(json).optJSONObject("forestBook");
            if (book != null) slot = book.optInt("active", 0);
        } catch (Exception ignored) { }
        return new File(filesDir, slot > 0 && slot < 4 ? "forest-backups-" + slot : "forest-backups");
    }
    private static boolean writeArchive(File filesDir, String json) {
        File dir = archiveFolder(filesDir, json);
        if (!dir.exists() && !dir.mkdirs()) return false;
        AtomicFile backup = new AtomicFile(new File(dir, "backup-" + System.currentTimeMillis() + "-" + System.nanoTime() + ".json"));
        if (!writeBackup(backup, json)) return false;
        File[] files = dir.listFiles(JSON_FILES);
        if (files != null) {
            java.util.Arrays.sort(files, NEWEST_FIRST);
            for (int i=10; i<files.length; i++) files[i].delete();
        }
        return true;
    }

    public final class LocalBridge {
        @JavascriptInterface public String read() {
            synchronized (SAVE_QUEUE) {
                String live = SAVE_QUEUE.claim(session);
                return live != null ? live : readState();
            }
        }
        @JavascriptInterface public String takeWallpaper() {
            String live = SAVE_QUEUE.claim(session);
            return live == null ? "" : live;
        }
        @JavascriptInterface public void leaveForest() {
            SAVE_QUEUE.leave(session);
        }
        private String readState() {
            if (!state.getBaseFile().exists() && !new File(state.getBaseFile()+".bak").exists()) {
                try { File legacy = new File(getFilesDir(), "ridleydesk-mobile.json");
                    return legacy.exists() ? new String(new AtomicFile(legacy).readFully(), StandardCharsets.UTF_8) : "";
                } catch (Exception e) { return "{\"storageError\":true}"; }
            }
            try { return new String(state.readFully(), StandardCharsets.UTF_8); }
            catch (Exception e) { return "{\"storageError\":true}"; }
        }
        private final ForestSaveQueue.Writer stateWriter = new ForestSaveQueue.Writer() {
            @Override public boolean write(String json) {
                if (!SAVE_QUEUE.owns(session) || !writeState(state, json)) return false;
                SAVE_QUEUE.committed();
                return true;
            }
        };
        @JavascriptInterface public boolean save(String json) {
            return SAVE_QUEUE.save(json, stateWriter);
        }
        @JavascriptInterface public boolean saveInBackground(String json, final int request) {
            if (json == null || json.length() > MAX_BYTES) return false;
            SAVE_QUEUE.enqueue(json, stateWriter, new ForestSaveQueue.Completion() {
                @Override public void finished(boolean saved) {
                    js("window.RidleyApp && RidleyApp.checkpointFinished(" + request + "," + saved + ")");
                }
            });
            return true;
        }
        @JavascriptInterface public boolean archive(String json) {
            synchronized (SAVE_QUEUE) { return writeArchive(getFilesDir(), json); }
        }
        // The normal save stays the single source for the app and live wallpaper.
        // Inactive gardens are accessed only during an explicit switch.
        private AtomicFile parkedGarden(int index) {
            return new AtomicFile(new File(getFilesDir(), "forest-parked-" + index + ".json"));
        }
        @JavascriptInterface public boolean parkGarden(int index, String json) {
            synchronized (SAVE_QUEUE) {
                return index >= 0 && index < 4 && SAVE_QUEUE.owns(session) && writeBackup(parkedGarden(index), json);
            }
        }
        @JavascriptInterface public String readGarden(int index) {
            synchronized (SAVE_QUEUE) {
                if (index < 0 || index >= 4 || !SAVE_QUEUE.owns(session)) return "";
                try { return new String(parkedGarden(index).readFully(), StandardCharsets.UTF_8); }
                catch (Exception e) { return ""; }
            }
        }
        private AtomicFile restartBackup(int slot) {
            return new AtomicFile(new File(getFilesDir(), "forest-before-restart-" + slot + ".json"));
        }
        @JavascriptInterface public boolean archiveBeforeRestart(int slot, String json) {
            synchronized (SAVE_QUEUE) {
                return slot >= 0 && slot < 8 && writeBackup(restartBackup(slot), json);
            }
        }
        @JavascriptInterface public String readRestartArchive(int slot) {
            synchronized (SAVE_QUEUE) {
                if (slot < 0 || slot >= 8) return "";
                try { return new String(restartBackup(slot).readFully(), StandardCharsets.UTF_8); }
                catch (Exception e) { return ""; }
            }
        }
        @JavascriptInterface public String readArchive() {
            synchronized (SAVE_QUEUE) { return readLatestArchive(); }
        }
        private String readLatestArchive() {
            File dir = archiveFolder(getFilesDir(), readState());
            File[] files = dir.listFiles(JSON_FILES);
            if (files == null) return "";
            java.util.Arrays.sort(files, NEWEST_FIRST);
            for (File f : files) try { return new String(new AtomicFile(f).readFully(), StandardCharsets.UTF_8); } catch (Exception ignored) { }
            return "";
        }
        @JavascriptInterface public void exportBackup(String json) {
            if (json.length() > MAX_BYTES) { message("백업 크기가 너무 큽니다."); return; }
            pendingExport = json;
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").addCategory(Intent.CATEGORY_OPENABLE);
                i.putExtra(Intent.EXTRA_TITLE, "Forest-of-Space-" + new java.text.SimpleDateFormat("yyyyMMdd-HHmm", java.util.Locale.US).format(new java.util.Date()) + ".json");
                try { startActivityForResult(i, EXPORT); } catch (Exception e) { message("파일 저장 앱을 열 수 없습니다."); }
            } });
        }
        @JavascriptInterface public void importBackup() {
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
                try { startActivityForResult(i, IMPORT); } catch (Exception e) { message("파일 선택 앱을 열 수 없습니다."); }
            } });
        }
        /** 0.8.2: save a photo of the world (PNG from the game canvas) to Pictures/여백의 숲. MediaStore needs no permission on API 29+. */
        @JavascriptInterface public String listPhotos() { return photoAlbum.list(); }
        @JavascriptInterface public boolean savePhoto(String dataUrl, String name, String caption) {
            return writePhoto(dataUrl, name, caption) != null;
        }
        @JavascriptInterface public int saveSeasonPhoto(String dataUrl, String name, String caption, String season, String group) {
            if (!PhotoAlbum.validTag(season, group)) return 0;
            Uri uri = writePhoto(dataUrl, name, caption);
            if (uri == null) return 0;
            return photoAlbum.pin(uri, caption, season, group) ? 1 : 2;
        }
        private Uri writePhoto(String dataUrl, String name, String caption) {
            final String head = "data:image/png;base64,";
            if (dataUrl == null || !dataUrl.startsWith(head) || dataUrl.length() > 4 * MAX_BYTES) return null;
            String file = (name == null || !name.matches("[\\p{L}\\p{N}._-]{1,80}\\.png")) ? "Forest-of-Space.png" : name;
            Uri uri = null;
            try {
                byte[] png = Base64.decode(dataUrl.substring(head.length()), Base64.DEFAULT);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, file);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, PhotoAlbum.DIRECTORY);
                v.put(MediaStore.Images.Media.IS_PENDING, 1);
                uri = getContentResolver().insert(PhotoAlbum.COLLECTION, v);
                if (uri == null) return null;
                try (OutputStream out = getContentResolver().openOutputStream(uri, "w")) {
                    if (out == null) throw new IllegalStateException();
                    out.write(png);
                }
                v.clear();
                v.put(MediaStore.Images.Media.IS_PENDING, 0);
                if (getContentResolver().update(uri, v, null, null) != 1) throw new IllegalStateException();
                photoAlbum.remember(uri, caption);
                return uri;
            } catch (Exception e) {
                if (uri != null) { try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) { } }
                return null;
            }
        }
        /* 1.1.7 video: the page streams a recording of the world canvas here in pieces (begin, chunk..., end), so a one-minute
           video never has to sit in memory as one string. 1.1.9: the pieces go to a temporary file first. The browser's recorder
           writes a fragmented file whose header says the video is 0 s long, so galleries showed only a few seconds; at the end it
           is copied sample by sample into a normal video file (MediaMuxer) with the real length, and saved to Movies/여백의 숲.
           If that copy fails on some phone, the recording is saved as it came. */
        private OutputStream videoOut; private File videoTmp; private String videoName, videoMime; private long videoBytes;
        @JavascriptInterface public synchronized boolean videoBegin(String name, String mime) {
            videoEnd(false);
            if (!"video/mp4".equals(mime) && !"video/webm".equals(mime)) return false;
            String ext = "video/mp4".equals(mime) ? "mp4" : "webm";
            videoName = (name == null || !name.matches("[\\p{L}\\p{N}._-]{1,80}\\." + ext)) ? "Forest-of-Space." + ext : name;
            videoMime = mime;
            try {
                videoTmp = new File(getCacheDir(), "recording.part");
                videoOut = new FileOutputStream(videoTmp, false);
                videoBytes = 0;
                return true;
            } catch (Exception e) { videoEnd(false); return false; }
        }
        @JavascriptInterface public synchronized boolean videoChunk(String base64) {
            if (videoOut == null || base64 == null) return false;
            try {
                byte[] b = Base64.decode(base64, Base64.DEFAULT);
                videoBytes += b.length;
                if (videoBytes > 20L * MAX_BYTES) throw new IllegalStateException();
                videoOut.write(b);
                return true;
            } catch (Exception e) { videoEnd(false); return false; }
        }
        @JavascriptInterface public synchronized boolean videoEnd(boolean keep) {
            OutputStream out = videoOut; File tmp = videoTmp; videoOut = null; videoTmp = null;
            boolean ok = keep && out != null && tmp != null && videoBytes > 0;
            if (out != null) { try { out.close(); } catch (Exception e) { ok = false; } }
            Uri uri = null;
            try {
                if (ok) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Video.Media.DISPLAY_NAME, videoName);
                    v.put(MediaStore.Video.Media.MIME_TYPE, videoMime);
                    v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/여백의 숲");
                    v.put(MediaStore.Video.Media.IS_PENDING, 1);
                    uri = getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new IllegalStateException();
                    try { remux(tmp, uri, "video/webm".equals(videoMime)); }
                    catch (Exception e) { copyFile(tmp, uri); }
                    v.clear();
                    v.put(MediaStore.Video.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, v, null, null);
                }
            } catch (Exception e) {
                ok = false;
                if (uri != null) { try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) { } }
            }
            if (tmp != null) tmp.delete();
            return ok;
        }
        private void copyFile(File src, Uri dst) throws Exception {
            try (InputStream in = new FileInputStream(src); OutputStream o = getContentResolver().openOutputStream(dst, "wt")) {
                if (o == null) throw new IllegalStateException();
                byte[] buf = new byte[1 << 16]; int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            }
        }
        private void remux(File src, Uri dst, boolean webm) throws Exception {
            MediaExtractor ex = new MediaExtractor(); MediaMuxer mx = null; ParcelFileDescriptor pfd = null;
            try {
                ex.setDataSource(src.getPath());
                pfd = getContentResolver().openFileDescriptor(dst, "rwt");
                if (pfd == null) throw new IllegalStateException();
                mx = new MediaMuxer(pfd.getFileDescriptor(), webm ? MediaMuxer.OutputFormat.MUXER_OUTPUT_WEBM : MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
                int n = ex.getTrackCount(), size = 1 << 21; int[] map = new int[n];
                for (int i = 0; i < n; i++) {
                    MediaFormat f = ex.getTrackFormat(i); String m = f.getString(MediaFormat.KEY_MIME);
                    if (m == null || !(m.startsWith("video/") || m.startsWith("audio/"))) { map[i] = -1; continue; }
                    ex.selectTrack(i); map[i] = mx.addTrack(f);
                    if (f.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) size = Math.max(size, f.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE));
                }
                mx.start();
                ByteBuffer buf = ByteBuffer.allocate(size); MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
                long base = -1; int count = 0;
                while (true) {
                    int len = ex.readSampleData(buf, 0);
                    if (len < 0) break;
                    int t = ex.getSampleTrackIndex(); long ts = ex.getSampleTime();
                    if (base < 0) base = ts;
                    if (t >= 0 && t < n && map[t] >= 0) {
                        info.set(0, len, Math.max(0, ts - base), (ex.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                        mx.writeSampleData(map[t], buf, info); count++;
                    }
                    ex.advance();
                }
                if (count == 0) throw new IllegalStateException();
                mx.stop();
            } finally {
                if (mx != null) { try { mx.release(); } catch (Exception ignored) { } }
                ex.release();
                if (pfd != null) { try { pfd.close(); } catch (Exception ignored) { } }
            }
        }
        /** 1.3.177: the wallpaper's framing, chosen in the app. A short text the wallpaper page validates when it reads it. */
        @JavascriptInterface public String wallpaperView() { return MainActivity.wallpaperView(MainActivity.this); }
        @JavascriptInterface public boolean setWallpaperView(String json) {
            if (json == null || json.length() > 400) return false;
            try { return getSharedPreferences(WALLPAPER_PREFS, MODE_PRIVATE).edit().putString("view", json).commit(); }
            catch (Exception e) { return false; }
        }
        /** 1.3.177: where the wallpaper was looking when it opened the app (empty when the app was opened any other way). */
        // 1.3.182: with where this view sits on the screen (the wallpaper covers the whole screen, this view starts below the status bar),
        // so the page can lay the same piece of forest over the same pixels.
        @JavascriptInterface public String entryView() {
            String v = takeEntryView(veiled);
            if (v.length() < 2 || v.charAt(v.length() - 1) != '}') return v;
            return v.substring(0, v.length() - 1) + ",\"top\":" + insetTop + ",\"left\":" + insetLeft + "}";
        }
        /** The page has the wallpaper's view in place (or has nothing to match): uncover the app. */
        @JavascriptInterface public void entryShown() {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (!veiled) {      // nothing is covered (an ordinary start, or the wait ran out): the page may go on at once
                    if (web != null && loaded) web.evaluateJavascript("window.RidleyApp && RidleyApp.entryRevealed && RidleyApp.entryRevealed()", null);
                    return;
                }
                ui.removeCallbacks(unveilSoft);
                ui.postDelayed(unveilSoft, Math.max(0, DIVE_MS - entryAge()));   // let the wallpaper finish leaning in first
            } });
        }
        /** 1.3.175: open the system screen that sets the forest as the live wallpaper. */
        @JavascriptInterface public void wallpaper() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try {
                    Intent pick = new Intent(android.app.WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
                    pick.putExtra(android.app.WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new android.content.ComponentName(MainActivity.this, ForestWallpaperService.class));
                    startActivity(pick);
                } catch (Exception first) {
                    try { startActivity(new Intent(android.app.WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER)); }
                    catch (Exception second) { message("이 기기에서는 바탕화면 설정을 열 수 없어요."); }
                }
            } });
        }
        /** Leave the choice of replacement and home/lock screens to Android. */
        @JavascriptInterface public void wallpaperPicker() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try {
                    startActivity(new Intent(Intent.ACTION_SET_WALLPAPER));
                } catch (android.content.ActivityNotFoundException | SecurityException unavailable) {
                    try {
                        startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS));
                        Toast.makeText(MainActivity.this, "설정에서 ‘배경화면’을 찾아 다른 배경을 선택해 주세요.", Toast.LENGTH_LONG).show();
                    } catch (android.content.ActivityNotFoundException | SecurityException blocked) {
                        message("휴대폰 설정에서 배경화면을 다른 사진으로 바꿔 주세요.");
                    }
                }
            } });
        }
        @JavascriptInterface public void theme(final boolean dark) {
            runOnUiThread(new Runnable() { @Override public void run() {
                getWindow().setStatusBarColor(Color.parseColor(dark ? "#232A27" : "#F7F4EC"));
                getWindow().setNavigationBarColor(Color.parseColor(dark ? "#232A27" : "#F7F4EC"));
                getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            } });
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) { pendingExport = null; return; }
        Uri uri = data.getData();
        try {
            if (request == EXPORT && pendingExport != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IllegalStateException();
                    out.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                }
                pendingExport = null; message("백업 파일을 저장했어요.");
            } else if (request == IMPORT) {
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    if (in == null) throw new IllegalStateException();
                    byte[] b = new byte[8192]; int n;
                    while ((n = in.read(b)) != -1) { bytes.write(b, 0, n); if (bytes.size() > MAX_BYTES) throw new IllegalArgumentException(); }
                }
                String text = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
                js("RidleyApp.offerImport("+JSONObject.quote(text)+")");
            }
        } catch (Exception e) { message("파일을 처리하지 못했어요. 원래 기록은 유지됩니다."); }
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.RidleyApp ? RidleyApp.back() : false", new android.webkit.ValueCallback<String>() { @Override public void onReceiveValue(String value) { if (!"true".equals(value)) moveTaskToBack(true); } });
    }
    @Override protected void onPause() {
        foreground = false;
        updateWallpaperCoverage();
        ui.removeCallbacks(resumePage);
        if (loaded) web.evaluateJavascript("RidleyApp.nativePause()", new android.webkit.ValueCallback<String>() { @Override public void onReceiveValue(String value) { if (!foreground && web != null) web.onPause(); } });
        else web.onPause();
        super.onPause();
    }
    // A running app that the wallpaper brings back starts here, before its window is drawn again.
    // 1.3.218: the app and the live wallpaper share one renderer. An app left in the background keeps its whole forest
    // loaded next to the wallpaper's; after a while it is closed (it was saved when it was paused) so the home screen has
    // the memory to itself. Only when the forest wallpaper is in use; the next start is an ordinary cold start.
    private static final long IDLE_CLOSE = 5 * 60 * 1000L;
    private final Runnable idleClose = new Runnable() {
        @Override public void run() { if (!foreground && !isFinishing() && ForestWallpaperService.inUse()) finish(); }
    };
    @Override protected void onStart() { super.onStart(); ui.removeCallbacks(idleClose); if (entryPending()) veil(); ForestWallpaperService.appForeground(true); }
    @Override protected void onStop() { unveil(false); ForestWallpaperService.appForeground(false); ui.removeCallbacks(idleClose); ui.postDelayed(idleClose, IDLE_CLOSE); super.onStop(); }
    @Override protected void onResume() {
        super.onResume(); foreground = true;
        updateWallpaperCoverage();
        if (web == null) return;
        web.onResume();
        ui.removeCallbacks(resumePage);
        long wait = settleWait();
        if (wait > 0) ui.postDelayed(resumePage, wait); else resumePage.run();
    }
    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        updateWallpaperCoverage();
    }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); /* No large backup payload in Bundle. */ }
    @Override protected void onDestroy() { ui.removeCallbacksAndMessages(null); SAVE_QUEUE.leave(session); if (web != null) { web.removeJavascriptInterface("RidleyNative"); web.destroy(); web = null; } super.onDestroy(); }
}
