package com.ridleydesk.mobile;

import android.app.ActivityOptions;
import android.app.Presentation;
import android.app.WallpaperManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.service.wallpaper.WallpaperService;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.util.ArrayList;

/**
 * 1.3.175 live wallpaper: the forest behind the home screen, watch-only.
 * The bundled wallpaper.html runs in a WebView that is shown on a private virtual display whose output is the
 * wallpaper surface. Only the visible installed surface may submit ticks while the app is away.
 * 1.3.177: spreading two fingers opens the app at the spot the wallpaper was showing; a tap on the empty home
 * screen and a swipe between home pages are passed on as small, view-only reactions.
 * 1.3.179: the picker's preview and the home screen share one forest. The service keeps a single view and only moves
 * its output between engines, so setting the wallpaper no longer loads the whole game two or three times over.
 * No lambdas (see MainActivity).
 */
public final class ForestWallpaperService extends WallpaperService {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String PAPER = "#F7F4EC";

    // One forest for the whole service (1.3.179). Engines come and go (the picker's preview, the home screen, on some
    // systems the lock screen); the loaded page stays, and only the surface it is shown on changes.
    private final ArrayList<ForestEngine> engines = new ArrayList<ForestEngine>();
    private VirtualDisplay display;
    private Presentation window;
    private WebView web;
    private boolean loaded, shown;
    private int width, height;
    private ForestEngine owner;      // the engine whose surface the forest is drawn on
    // A renderer can be reclaimed while the launcher stays visible. Android need not send
    // another visibility callback. Rebuild once per visible session, after the dead view is gone.
    private final Handler ui = new Handler(Looper.getMainLooper());
    private boolean retried;
    private final Runnable recover = new Runnable() {
        @Override public void run() {
            if (web != null) return;
            for (ForestEngine e : engines) {
                if (e.ready()) { choose(null); return; }
            }
        }
    };

    @Override public Engine onCreateEngine() { ForestEngine e = new ForestEngine(); engines.add(e); return e; }
    @Override public void onDestroy() { ui.removeCallbacks(recover); engines.clear(); owner = null; release(); super.onDestroy(); }

    private WallpaperBridge bridge;
    /** Generation-checked bridge. The name matches the app's bridge because the world code keys the creek on it. */
    final class WallpaperBridge {
        final Object surface = new Object();
        @JavascriptInterface public String read() { return MainActivity.readSavedForWallpaper(ForestWallpaperService.this); }
        @JavascriptInterface public String stamp() { return MainActivity.SAVE_QUEUE.stamp(surface); }
        @JavascriptInterface public boolean publish(String stamp, String json) {
            return MainActivity.publishWallpaper(ForestWallpaperService.this, surface, stamp, json);
        }
        @JavascriptInterface public String view() { return MainActivity.wallpaperView(ForestWallpaperService.this); }
    }

    /** Who shows the forest now: an engine that is visible and has a surface; the preview first, otherwise whoever has it. */
    private void choose(ForestEngine changed) {
        ForestEngine next = owner != null && owner.ready() ? owner : null;
        for (int i = 0; i < engines.size(); i++) {
            ForestEngine e = engines.get(i);
            if (e.ready() && (next == null || e.isPreview() && !next.isPreview())) next = e;
        }
        if (next == null) {
            ui.removeCallbacks(recover);
            retried = false;
            // Nobody is looking. Start loading for an engine that already has a surface so the first look is not a wait;
            // otherwise keep everything where it is and only stop drawing.
            if (web == null && owner == null) {
                for (int i = 0; i < engines.size(); i++) if (engines.get(i).surfaced()) { bind(engines.get(i)); break; }
            } else if (owner != null && owner == changed && owner.surfaced()) bind(owner);
            present(false, false);
            return;
        }
        boolean moved = next != owner || next == changed || web == null || window == null || !window.isShowing();
        if (moved) bind(next);
        present(web != null && owner == next, moved);
    }
    private void bind(ForestEngine e) {
        SurfaceHolder holder = e.getSurfaceHolder();
        try {
            if (display != null && web != null && window != null && window.isShowing() && e.w == width && e.h == height) display.setSurface(holder.getSurface());
            else { release(); build(holder, e.w, e.h); }
            owner = e;
            e.lastOffset = -1;
        } catch (Throwable t) {
            release();
            owner = null;
            e.paintFailure(holder, t);
        }
    }
    private void unbind(ForestEngine e) {
        if (owner != e) return;
        if (display != null) { try { display.setSurface(null); } catch (Throwable ignored) { } }
        owner = null;
    }
    private void build(SurfaceHolder holder, int w, int h) {
        width = w; height = h;
        DisplayManager manager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        int dpi = getResources().getDisplayMetrics().densityDpi;
        display = manager.createVirtualDisplay("forest-wallpaper", w, h, dpi, holder.getSurface(), 0);
        window = new Presentation(this, display.getDisplay());
        web = new WebView(window.getContext());
        web.setBackgroundColor(Color.parseColor(PAPER));
        WebSettings s = web.getSettings();
        // The game is bundled JavaScript. Only bundled assets are ever served to this view (see shouldInterceptRequest),
        // navigation is refused, and file/content URLs are off, as in MainActivity.
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);
        // The view lives on a hidden display; keep its renderer at full priority while it is the thing on screen.
        try { web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false); } catch (Throwable ignored) { }
        bridge = new WallpaperBridge();
        web.addJavascriptInterface(bridge, "RidleyNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!"https".equals(u.getScheme()) || !"appassets.androidplatform.net".equals(u.getHost())) return empty();
                String path = u.getPath();
                if (path == null || path.contains("..")) return empty();
                String mime = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : path.endsWith(".png") ? "image/png" : path.endsWith(".webp") ? "image/webp" : path.endsWith(".jpg") ? "image/jpeg" : path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".json") ? "application/json" : "text/html";
                try { return new WebResourceResponse(mime, "UTF-8", getAssets().open("web" + path)); }
                catch (Exception e) { return empty(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public void onPageFinished(WebView v, String url) {
                if (v != web) return;
                loaded = true;
                present(owner != null && owner.ready(), true);
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                if (v != web) return true;
                release();
                if (!retried && owner != null && owner.ready()) {
                    retried = true;
                    ui.postDelayed(recover, 500);
                }
                return true;
            }
        });
        FrameLayout root = new FrameLayout(window.getContext());
        root.setBackgroundColor(Color.parseColor(PAPER));
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        window.setContentView(root);
        window.setCancelable(false);
        // The hidden display must never take key focus or touches away from the home screen. Drawing is hardware accelerated
        // (the flag is what an activity's window gets; a window opened from a service is asked for it explicitly).
        int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED;
        window.getWindow().setFlags(flags, flags);
        window.show();
        web.loadUrl(ORIGIN + "wallpaper.html");
    }
    private WebResourceResponse empty() { return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0])); }
    private boolean saving() {
        try { PowerManager power = (PowerManager) getSystemService(Context.POWER_SERVICE); return power != null && power.isPowerSaveMode(); }
        catch (Throwable e) { return false; }
    }
    /** Draw or stop. The page is told only when this changes, or when the forest moved to another surface (it then re-reads the save and the framing). */
    private void present(boolean on, boolean force) {
        if (web == null) { shown = false; return; }
        if (on == shown && !force) return;
        MainActivity.SAVE_QUEUE.display(bridge.surface, on && owner != null && !owner.isPreview());
        shown = on;
        if (on) web.onResume();
        if (loaded) web.evaluateJavascript("window.ForestWallpaper&&ForestWallpaper.show(" + on + "," + (on && saving()) + ")", null);
        if (!on) web.onPause();
    }
    private void js(String code) { if (web != null && loaded) web.evaluateJavascript(code, null); }
    private void release() {
        if (bridge != null) MainActivity.SAVE_QUEUE.display(bridge.surface, false);
        bridge = null;
        loaded = false; shown = false; width = 0; height = 0;
        if (web != null) {
            try { web.removeJavascriptInterface("RidleyNative"); web.stopLoading(); } catch (Throwable ignored) { }
        }
        if (window != null) { try { window.dismiss(); } catch (Throwable ignored) { } window = null; }
        if (web != null) { try { web.destroy(); } catch (Throwable ignored) { } web = null; }
        if (display != null) { try { display.release(); } catch (Throwable ignored) { } display = null; }
    }

    final class ForestEngine extends Engine {
        private boolean visible, pinching, opened;
        private int w, h;            // this engine's surface, 0 while it has none
        private float pinchStart, lastScale, lastOffset = -1;

        boolean surfaced() {
            if (w <= 0 || h <= 0) return false;
            SurfaceHolder holder = getSurfaceHolder();
            return holder != null && holder.getSurface() != null && holder.getSurface().isValid();
        }
        boolean ready() { return visible && surfaced(); }

        @Override public void onCreate(SurfaceHolder holder) {
            super.onCreate(holder);
            setTouchEventsEnabled(true);
        }
        @Override public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            w = width; h = height;
            choose(this);
        }
        @Override public void onSurfaceRedrawNeeded(SurfaceHolder holder) {
            super.onSurfaceRedrawNeeded(holder);
            if (ready() && owner == this && web != null) web.postInvalidateOnAnimation();
        }
        @Override public void onSurfaceDestroyed(SurfaceHolder holder) {
            // Keep the loaded forest: only the output goes away, or moves to another engine that is on screen.
            w = 0; h = 0;
            unbind(this);
            choose(null);
            super.onSurfaceDestroyed(holder);
        }
        @Override public void onVisibilityChanged(boolean now) {
            visible = now;
            choose(null);
        }
        @Override public void onDestroy() {
            visible = false; w = 0; h = 0;
            engines.remove(this);
            unbind(this);
            choose(null);
            super.onDestroy();
        }
        // A swipe between home pages: the forest drifts a little with it.
        @Override public void onOffsetsChanged(float xOffset, float yOffset, float xStep, float yStep, int xPixels, int yPixels) {
            if (owner != this || Float.isNaN(xOffset) || Float.isNaN(xStep) || Math.abs(xOffset - lastOffset) < .004f) return;
            lastOffset = xOffset;
            js("window.ForestWallpaper&&ForestWallpaper.drift(" + xOffset + "," + xStep + ")");
        }
        // A tap on the empty home screen (the launcher reports it): an ink ripple, and a resting friend nearby looks over.
        @Override public Bundle onCommand(String action, int x, int y, int z, Bundle extras, boolean resultRequested) {
            if (WallpaperManager.COMMAND_TAP.equals(action) && owner == this && visible && !pinching) {
                float d = getResources().getDisplayMetrics().density;
                js("window.ForestWallpaper&&ForestWallpaper.tap(" + (x / d) + "," + (y / d) + ")");
            }
            return super.onCommand(action, x, y, z, extras, resultRequested);
        }

        /** A test build aid: when the forest cannot be shown, say why on the wallpaper itself. */
        void paintFailure(SurfaceHolder holder, Throwable e) {
            Canvas c = null;
            try {
                c = holder.lockCanvas();
                if (c == null) return;
                c.drawColor(Color.parseColor(PAPER));
                Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
                p.setColor(Color.parseColor("#5B6257"));
                float d = getResources().getDisplayMetrics().density;
                p.setTextSize(15 * d);
                c.drawText("숲 바탕화면을 띄우지 못했어요", 24 * d, c.getHeight() * .42f, p);
                p.setTextSize(11 * d);
                String detail = e.getClass().getSimpleName() + (e.getMessage() == null ? "" : " · " + e.getMessage());
                int line = 0;
                for (int i = 0; i < detail.length() && line < 6; i += 42, line++)
                    c.drawText(detail.substring(i, Math.min(detail.length(), i + 42)), 24 * d, c.getHeight() * .42f + (22 + 16 * line) * d, p);
            } catch (Throwable ignored) {
            } finally {
                if (c != null) { try { holder.unlockCanvasAndPost(c); } catch (Throwable ignored) { } }
            }
        }

        // Spreading two fingers on the home screen leans into the forest, then opens the app.
        @Override public void onTouchEvent(MotionEvent e) {
            int action = e.getActionMasked();
            if (owner != this) return;
            if (action == MotionEvent.ACTION_POINTER_DOWN && e.getPointerCount() == 2) {
                pinchStart = span(e); pinching = pinchStart > 1; opened = false; lastScale = 1;
            } else if (action == MotionEvent.ACTION_MOVE && pinching && e.getPointerCount() >= 2) {
                float now = span(e), scale = now / pinchStart;
                if (Math.abs(scale - lastScale) >= .02f) { lastScale = scale; js("window.ForestWallpaper&&ForestWallpaper.pinch(" + scale + ")"); }
                float grown = (now - pinchStart) / getResources().getDisplayMetrics().density;
                if (!opened && !isPreview() && scale >= 1.4f && grown >= 90) { opened = true; openApp(); }
            } else if (pinching && (action == MotionEvent.ACTION_POINTER_UP || action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL)) {
                pinching = false;
                js("window.ForestWallpaper&&ForestWallpaper.pinchEnd()");
            }
        }
        private float span(MotionEvent e) {
            float dx = e.getX(0) - e.getX(1), dy = e.getY(0) - e.getY(1);
            return (float) Math.sqrt(dx * dx + dy * dy);
        }
        // The app opens where the wallpaper is looking. The page leans in a little further and holds that view still;
        // it says where that is, the framing is handed over, and the app is brought up underneath it (1.3.182).
        private void openApp() {
            if (web == null || !loaded) { launch(); return; }
            try {
                web.evaluateJavascript("window.ForestWallpaper?(ForestWallpaper.dive?ForestWallpaper.dive():ForestWallpaper.view()):null", new ValueCallback<String>() {
                    @Override public void onReceiveValue(String value) {
                        if (framing(value)) MainActivity.offerEntryView(value);
                        launch();
                    }
                });
            } catch (Throwable e) { launch(); }
        }
        /** Only a short flat object of numbers is passed on (centre, width, how far it leaned in, the size of this screen). */
        private boolean framing(String v) {
            if (v == null || v.length() < 8 || v.length() > 160 || v.charAt(0) != '{' || v.charAt(v.length() - 1) != '}') return false;
            for (int i = 1; i < v.length() - 1; i++) {
                char c = v.charAt(i);
                if (!(c >= '0' && c <= '9' || c >= 'a' && c <= 'z' || c == '"' || c == ':' || c == ',' || c == '.' || c == '-')) return false;
            }
            return true;
        }
        private void launch() {
            try {
                // 1.3.182: through EntryActivity, so that no splash and no picture of the app's last screen is put in between.
                // It joins the app's task (or starts it) and brings MainActivity up inside it. Nothing of the app animates in:
                // the home screen's icons fade and the forest stays.
                Intent enter = new Intent(ForestWallpaperService.this, EntryActivity.class);
                enter.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(enter, ActivityOptions.makeCustomAnimation(ForestWallpaperService.this, 0, android.R.anim.fade_out).toBundle());
            } catch (Throwable e) {
                try {
                    Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
                    if (launch == null) launch = new Intent(ForestWallpaperService.this, MainActivity.class);
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                    startActivity(launch);
                } catch (Throwable ignored) { }
            }
        }
    }
}
