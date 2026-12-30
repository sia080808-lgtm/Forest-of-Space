package com.ridleydesk.mobile;

import android.app.ActivityOptions;
import android.app.KeyguardManager;
import android.app.Presentation;
import android.app.WallpaperManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.service.wallpaper.WallpaperService;
import android.view.MotionEvent;
import android.view.PixelCopy;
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
 * 1.3.218: the home screen could stay paper-white until the process was killed. The view is now rebuilt more than once
 * after its renderer is lost, a page that stops answering is rebuilt, and the forest is put down while the app itself
 * is in front (two copies of the game in one renderer was the memory pressure behind both the lag and the loss).
 * A rebuilt forest is attached to a surface that has shown one before only once it has drawn, so the last picture
 * stays up instead of blank paper.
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
    private boolean screenOn;
    private int width, height;
    private ForestEngine owner;      // the engine whose surface the forest is drawn on
    // A renderer can be reclaimed while the launcher stays visible. Android need not send
    // another visibility callback. Back off after three fast retries, but never give up while visible.
    private final Handler ui = new Handler(Looper.getMainLooper());
    private static final int RETRIES = 3;
    private int retries;
    private final Runnable recover = new Runnable() {
        @Override public void run() {
            if (web != null) return;
            for (ForestEngine e : engines) {
                if (e.ready()) { choose(null); return; }
            }
        }
    };
    private void rebuildSoon() {
        ui.removeCallbacks(recover);
        if (owner == null || !owner.ready()) return;
        ui.postDelayed(recover, retries < RETRIES ? 500L << (2 * retries) : 60000L);
        if (retries < RETRIES) retries++;
    }

    // 1.3.218: the app and the wallpaper share one renderer. While the app is in front the wallpaper is not seen, so
    // its whole forest (every picture, every baked canvas) is put down after a short wait and loaded again on the way home.
    private static ForestWallpaperService live;
    private static boolean gameCoveringWallpaper;
    // 1.3.236 (사용자: "바탕화면 설정 들어갔다가 게임 돌아오면 렉이 엄청 걸리거든"): the forest loaded for the picker's preview
    // shares the app's renderer; it is let go the moment the app is back in front (REST_PREVIEW), and a forest that is the
    // real wallpaper after a few seconds instead of twenty.
    private static final long REST_AFTER = 3000, REST_PREVIEW = 0, PULSE = 5000, PULSE_LOADING = 1000;
    private boolean appFront;
    // 1.3.218 put the whole forest down three seconds after the app came to the front and loaded it again on the way
    // home. Every return therefore rebuilt the game from nothing (hundreds of pictures): the home screen stood still on
    // the last frame, the zoomed one left by the dive, and showed blank paper whenever the surface had no earlier
    // frame to hold. The forest of the installed wallpaper now only sleeps while the app is in front: it draws one
    // frame at the resting composition (the app covers it by now) and is paused. Coming home resumes it at once.
    // It is put down only when Android reports memory pressure (onTrimMemory), when its renderer is lost, or when it
    // is the picker's preview. Same resolution and pictures as before.
    private static final long SETTLE = 350;
    private boolean settling;
    private final Runnable rest = new Runnable() {
        @Override public void run() {
            if (!(appFront || gameCoveringWallpaper) || shown || web == null || settling) return;
            if (loaded && attached && owner != null && owner.painted && !owner.isPreview()) {
                try {
                    web.onResume();
                    web.evaluateJavascript("window.ForestWallpaper&&ForestWallpaper.settle?ForestWallpaper.settle():false", null);
                    web.postInvalidateOnAnimation();
                    settling = true;
                    ui.postDelayed(ForestWallpaperService.this.letGo, SETTLE);
                    return;
                } catch (RuntimeException ignored) { }
            }
            if (!keepAsleep()) release();
        }
    };
    private final Runnable letGo = new Runnable() {
        @Override public void run() {
            settling = false;
            if (shown || web == null) return;
            if ((appFront || gameCoveringWallpaper) && !keepAsleep()) release();
            else { try { web.onPause(); } catch (RuntimeException ignored) { } }
        }
    };
    /** A loaded forest that is the installed wallpaper stays in memory, paused, while the app is in front. */
    private boolean keepAsleep() { return loaded && inUse() && (owner == null || !owner.isPreview()); }
    @Override public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        // Running low or critical while something of ours is in front, or the process is a candidate for removal.
        boolean pressed = level == TRIM_MEMORY_RUNNING_LOW || level == TRIM_MEMORY_RUNNING_CRITICAL || level >= TRIM_MEMORY_BACKGROUND;
        if (pressed && !shown && web != null && (appFront || gameCoveringWallpaper)) {
            ui.removeCallbacks(rest);
            release();
        }
    }
    @Override public void onLowMemory() {
        super.onLowMemory();
        if (!shown && web != null && (appFront || gameCoveringWallpaper)) { ui.removeCallbacks(rest); release(); }
    }
    private long restAfter() { return (owner != null && owner.isPreview()) || !inUse() ? REST_PREVIEW : REST_AFTER; }
    static void gameCoversWallpaper(boolean covered) {
        if (gameCoveringWallpaper == covered) return;
        gameCoveringWallpaper = covered;
        if (live != null) live.choose(null, covered);
    }
    static void confirmGameEntry() {
        ForestWallpaperService s = live;
        if (s != null && s.shown) s.js("window.ForestWallpaper&&ForestWallpaper.confirmEntry()");
    }
    /** The forest is set as the wallpaper (an engine that is not the picker's preview exists). */
    static boolean inUse() {
        ForestWallpaperService s = live;
        if (s == null) return false;
        for (int i = 0; i < s.engines.size(); i++) if (!s.engines.get(i).isPreview()) return true;
        return false;
    }
    static void appForeground(boolean on) {
        ForestWallpaperService s = live;
        if (s == null) return;
        s.appFront = on;
        s.ui.removeCallbacks(s.rest);
        if (on) s.ui.postDelayed(s.rest, s.restAfter());
        else s.choose(null, true);
    }

    private boolean locked() {
        KeyguardManager keyguard = getSystemService(KeyguardManager.class);
        return keyguard != null && keyguard.isKeyguardLocked();
    }
    private boolean canShow() { return screenOn && (!gameCoveringWallpaper || locked()); }
    // A launcher can keep the same wallpaper engine visible across screen off and keyguard.
    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            screenOn = !Intent.ACTION_SCREEN_OFF.equals(intent.getAction());
            if (!screenOn) MainActivity.discardEntryView();
            choose(null, true);
        }
    };

    // A forest rebuilt for a surface that already showed one is drawn off-screen first (attached == false).
    private boolean attached = true;
    private WallpaperHealth watch;

    private void restart(String reason) {
        android.util.Log.w("ForestWallpaper", reason);
        release();
        rebuildSoon();
    }

    private void schedulePulse(long delay) {
        ui.removeCallbacks(pulse);
        if (shown) ui.postDelayed(pulse, delay);
    }

    // Sample only the wallpaper's own output. No launcher UI, full-size copy or saved image.
    // A failed readback is inconclusive, not evidence of a blank frame.
    private void checkOutput(final WallpaperHealth run) {
        if (owner == null || !owner.ready() || run.sampling) return;
        run.sampling = true;
        final int w = 16, h = 24;
        try {
            final Bitmap sample = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            PixelCopy.request(owner.getSurfaceHolder().getSurface(), sample, new PixelCopy.OnPixelCopyFinishedListener() {
                @Override public void onPixelCopyFinished(int result) {
                    try {
                        if (run != watch || !shown) return;
                        boolean blank = false;
                        if (result == PixelCopy.SUCCESS) {
                            int[] pixels = new int[w * h];
                            sample.getPixels(pixels, 0, w, 0, 0, w, h);
                            blank = WallpaperHealth.paper(pixels);
                        }
                        if (run.blankAgain(blank)) restart("Repeated blank wallpaper frames");
                        else if (blank) {
                            web.postInvalidateOnAnimation();
                            schedulePulse(PULSE_LOADING);
                        } else retries = 0;
                    } finally { run.sampling = false; sample.recycle(); }
                }
            }, ui);
        } catch (RuntimeException unavailable) {
            run.sampling = false;
            run.blankAgain(false);
            retries = 0;
        }
    }

    private void heard(WallpaperHealth run, String value) {
        if (watch != run || !shown) return;
        int n = "2".equals(value) ? 2 : "1".equals(value) ? 1 : 0;
        run.heard(n, SystemClock.uptimeMillis());
        if (!attached) {
            // Some displays suspend animation until they have an output. Allow a ready
            // page to start there, but never attach a still-loading page on a timer.
            if (n != 2 && run.idleReady < 3) return;
            if (owner == null || !owner.ready()) return;
            try { display.setSurface(owner.getSurfaceHolder().getSurface()); }
            catch (RuntimeException failure) { restart("Could not attach wallpaper"); return; }
            attached = true;
            web.postInvalidateOnAnimation();
            return;
        }
        if (n == 2) {
            owner.painted = true;
            schedulePulse(PULSE);
            checkOutput(run);
        } else if (n == 1) web.postInvalidateOnAnimation();
    }

    private final Runnable pulse = new Runnable() {
        @Override public void run() {
            final WallpaperHealth run = watch;
            if (web == null || !shown || run == null) return;
            if (run.expired(SystemClock.uptimeMillis())) {
                restart(run.drawing ? "Wallpaper stopped drawing" : "Wallpaper failed to start drawing");
                return;
            }
            // Keep the deadline running even before onPageFinished and during a pending
            // JS call. Never queue more work behind a page that stopped responding.
            schedulePulse(PULSE_LOADING);
            if (loaded && !run.pending) {
                run.pending = true;
                try {
                    web.evaluateJavascript("window.ForestWallpaper&&ForestWallpaper.pulse?ForestWallpaper.pulse():0",
                        new ValueCallback<String>() {
                            @Override public void onReceiveValue(String value) { heard(run, value); }
                        });
                } catch (RuntimeException failure) { restart("Wallpaper probe failed"); }
            }
        }
    };

    @Override public Engine onCreateEngine() { ForestEngine e = new ForestEngine(); engines.add(e); return e; }
    @Override public void onCreate() {
        super.onCreate();
        PowerManager power = getSystemService(PowerManager.class);
        screenOn = power == null || power.isInteractive();
        IntentFilter filter = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        filter.addAction(Intent.ACTION_SCREEN_ON);
        filter.addAction(Intent.ACTION_USER_PRESENT);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screen, filter, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(screen, filter);
        live = this;
    }
    @Override public void onDestroy() {
        ui.removeCallbacks(recover);
        ui.removeCallbacks(rest);
        ui.removeCallbacks(letGo);
        unregisterReceiver(screen);
        if (live == this) live = null;
        engines.clear(); owner = null;
        release();
        super.onDestroy();
    }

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
        @JavascriptInterface public void frameReady() {
            ui.post(new Runnable() {
                @Override public void run() {
                    if (bridge == WallpaperBridge.this && shown && !attached && watch != null) heard(watch, "2");
                }
            });
        }
    }

    /** Who shows the forest now: an engine that is visible and has a surface; the preview first, otherwise whoever has it. */
    private void choose(ForestEngine changed) { choose(changed, false); }
    private void choose(ForestEngine changed, boolean refresh) {
        ForestEngine next = owner != null && owner.ready() ? owner : null;
        for (int i = 0; i < engines.size(); i++) {
            ForestEngine e = engines.get(i);
            if (e.ready() && (next == null || e.isPreview() && !next.isPreview())) next = e;
        }
        if (next == null) {
            ui.removeCallbacks(recover);
            retries = 0;
            // Nobody is looking. Start loading for an engine that already has a surface so the first look is not a wait;
            // otherwise keep everything where it is and only stop drawing.
            if (web == null && owner == null && !appFront && canShow()) {
                for (int i = 0; i < engines.size(); i++) if (engines.get(i).surfaced()) { bind(engines.get(i)); break; }
            } else if (owner != null && owner == changed && owner.surfaced() && canShow()) bind(owner);
            present(false, refresh);
            return;
        }
        boolean moved = next != owner || next == changed || web == null || window == null || !window.isShowing();
        if (moved) bind(next);
        present(web != null && owner == next, moved || refresh);
    }
    private void bind(ForestEngine e) {
        if (owner != null) owner.resetGesture();
        SurfaceHolder holder = e.getSurfaceHolder();
        try {
            if (display != null && web != null && window != null && window.isShowing() && e.w == width && e.h == height) {
                if (attached || !e.painted) {
                    display.setSurface(holder.getSurface());
                    attached = true;
                }
            } else {
                release();
                // Keep the previous frame on the first rebuild. If a device cannot load
                // without an active surface, let the following retry start attached.
                boolean hold = e.painted && retries <= 1;
                try { build(holder, e.w, e.h, hold); }
                catch (Throwable t) { if (!hold) throw t; release(); build(holder, e.w, e.h, false); }
            }
            owner = e;
            e.lastOffset = -1;
        } catch (Throwable t) {
            release();
            owner = e;
            rebuildSoon();
            android.util.Log.w("ForestWallpaper", "Wallpaper bind failed: " + t.getClass().getSimpleName());
        }
    }
    private void unbind(ForestEngine e) {
        e.resetGesture();
        if (owner != e) return;
        if (display != null) { try { display.setSurface(null); } catch (Throwable ignored) { } }
        owner = null;
    }
    private void build(SurfaceHolder holder, int w, int h, boolean hold) {
        width = w; height = h;
        attached = !hold;
        DisplayManager manager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        int dpi = getResources().getDisplayMetrics().densityDpi;
        display = manager.createVirtualDisplay("forest-wallpaper", w, h, dpi, hold ? null : holder.getSurface(), 0);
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
                rebuildSoon();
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
        if ((!on || force) && owner != null) owner.resetGesture();
        if (web == null) { shown = false; return; }
        if (on == shown && !force) return;
        MainActivity.SAVE_QUEUE.display(bridge.surface, on && owner != null && !owner.isPreview());
        // Coming home from another app usually reuses a paused, already painted view.
        boolean becameVisible = on && !shown;
        boolean returning = on && (becameVisible || force) && loaded && attached && owner != null && owner.painted;
        shown = on;
        watch = on ? new WallpaperHealth(SystemClock.uptimeMillis(), returning) : null;
        if (on) {
            web.onResume();
            if (returning) web.postInvalidateOnAnimation();
            ui.removeCallbacks(rest);
            schedulePulse(0);
        }
        else { ui.removeCallbacks(pulse); if (appFront || gameCoveringWallpaper) { ui.removeCallbacks(rest); ui.postDelayed(rest, restAfter()); } }
        showPage(on, becameVisible || force);
        if (!on) web.onPause();
    }
    private void showPage(boolean on, boolean returning) {
        js("window.ForestWallpaper&&ForestWallpaper.show(" + on + "," + (on && saving()) + "," + returning + "," + (on && !attached) + ")");
    }
    private void js(String code) { if (web != null && loaded) web.evaluateJavascript(code, null); }
    private void release() {
        if (owner != null) owner.resetGesture();
        if (bridge != null) MainActivity.SAVE_QUEUE.display(bridge.surface, false);
        bridge = null;
        watch = null; ui.removeCallbacks(pulse);
        ui.removeCallbacks(letGo); settling = false;
        attached = true;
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
        private int gesture;
        boolean painted;             // this surface has shown a forest: a rebuilt one waits off-screen until it draws
        private int w, h;            // this engine's surface, 0 while it has none
        private float pinchStart, lastScale, lastOffset = -1;

        boolean surfaced() {
            if (w <= 0 || h <= 0) return false;
            SurfaceHolder holder = getSurfaceHolder();
            return holder != null && holder.getSurface() != null && holder.getSurface().isValid();
        }
        boolean ready() { return visible && surfaced() && canShow(); }

        void resetGesture() {
            pinching = false;
            opened = false;
            gesture++;
        }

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
            w = 0; h = 0; painted = false;
            unbind(this);
            choose(null);
            super.onSurfaceDestroyed(holder);
        }
        @Override public void onVisibilityChanged(boolean now) {
            visible = now;
            if (!now) resetGesture();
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
            if (WallpaperManager.COMMAND_TAP.equals(action) && owner == this && shown && !pinching && !locked()) {
                float d = getResources().getDisplayMetrics().density;
                js("window.ForestWallpaper&&ForestWallpaper.tap(" + (x / d) + "," + (y / d) + ")");
            }
            return super.onCommand(action, x, y, z, extras, resultRequested);
        }

        // Spreading two fingers on the home screen leans into the forest, then opens the app.
        @Override public void onTouchEvent(MotionEvent e) {
            int action = e.getActionMasked();
            if (owner != this || !shown || !screenOn) return;
            if (action == MotionEvent.ACTION_POINTER_DOWN && e.getPointerCount() == 2) {
                resetGesture();
                if (locked()) return;
                pinchStart = span(e); pinching = pinchStart > 1; opened = false; lastScale = 1;
            } else if (action == MotionEvent.ACTION_MOVE && pinching && !opened && e.getPointerCount() >= 2) {
                float now = span(e), scale = now / pinchStart;
                if (Math.abs(scale - lastScale) >= .02f) { lastScale = scale; js("window.ForestWallpaper&&ForestWallpaper.pinch(" + scale + ")"); }
                float grown = (now - pinchStart) / getResources().getDisplayMetrics().density;
                if (!isPreview() && scale >= 1.4f && grown >= 90) { opened = true; openApp(); }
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
            if (locked()) { js("window.ForestWallpaper&&ForestWallpaper.pinchEnd()"); resetGesture(); return; }
            if (web == null || !loaded) { launch(); return; }
            final int currentGesture = gesture;
            try {
                web.evaluateJavascript("window.ForestWallpaper?(ForestWallpaper.dive?ForestWallpaper.dive():ForestWallpaper.view()):null", new ValueCallback<String>() {
                    @Override public void onReceiveValue(String value) {
                        if (owner != ForestEngine.this || currentGesture != gesture || !shown || !screenOn || locked()) return;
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
