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

/**
 * 1.3.175 live wallpaper: the forest behind the home screen, watch-only.
 * The bundled wallpaper.html runs in a WebView that is shown on a private virtual display whose output is the
 * wallpaper surface. The page can only read (the save, its timestamp, the framing chosen in the app); there is no
 * write path from here. It draws only while the home screen is visible.
 * 1.3.177: spreading two fingers opens the app at the spot the wallpaper was showing; a tap on the empty home
 * screen and a swipe between home pages are passed on as small, view-only reactions.
 * No lambdas (see MainActivity).
 */
public final class ForestWallpaperService extends WallpaperService {
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String PAPER = "#F7F4EC";

    @Override public Engine onCreateEngine() { return new ForestEngine(); }

    /** Read-only bridge. The name matches the app's bridge because the world code keys the creek on it. */
    final class ReadOnlyBridge {
        @JavascriptInterface public String read() { return MainActivity.readSavedForWallpaper(ForestWallpaperService.this); }
        @JavascriptInterface public String stamp() { return MainActivity.savedStamp(ForestWallpaperService.this); }
        @JavascriptInterface public String view() { return MainActivity.wallpaperView(ForestWallpaperService.this); }
    }

    final class ForestEngine extends Engine {
        private VirtualDisplay display;
        private Presentation window;
        private WebView web;
        private boolean loaded, visible, pinching, opened;
        private int width, height;
        private float pinchStart, lastScale, lastOffset = -1;

        @Override public void onCreate(SurfaceHolder holder) {
            super.onCreate(holder);
            setTouchEventsEnabled(true);
        }
        @Override public void onSurfaceChanged(SurfaceHolder holder, int format, int w, int h) {
            super.onSurfaceChanged(holder, format, w, h);
            attach(holder, w, h);
        }
        @Override public void onSurfaceDestroyed(SurfaceHolder holder) {
            // Keep the loaded forest: only the output goes away. A surface of the same size is attached again without a reload.
            if (display != null) { try { display.setSurface(null); } catch (Throwable ignored) { } }
            super.onSurfaceDestroyed(holder);
        }
        @Override public void onVisibilityChanged(boolean shown) {
            visible = shown;
            sync();
        }
        @Override public void onDestroy() {
            release();
            super.onDestroy();
        }
        // A swipe between home pages: the forest drifts a little with it.
        @Override public void onOffsetsChanged(float xOffset, float yOffset, float xStep, float yStep, int xPixels, int yPixels) {
            if (Float.isNaN(xOffset) || Float.isNaN(xStep) || Math.abs(xOffset - lastOffset) < .004f) return;
            lastOffset = xOffset;
            js("window.ForestWallpaper&&ForestWallpaper.drift(" + xOffset + "," + xStep + ")");
        }
        // A tap on the empty home screen (the launcher reports it): an ink ripple, and a resting friend nearby looks over.
        @Override public Bundle onCommand(String action, int x, int y, int z, Bundle extras, boolean resultRequested) {
            if (WallpaperManager.COMMAND_TAP.equals(action) && visible && !pinching) {
                float d = getResources().getDisplayMetrics().density;
                js("window.ForestWallpaper&&ForestWallpaper.tap(" + (x / d) + "," + (y / d) + ")");
            }
            return super.onCommand(action, x, y, z, extras, resultRequested);
        }
        private boolean saving() {
            try { PowerManager power = (PowerManager) getSystemService(Context.POWER_SERVICE); return power != null && power.isPowerSaveMode(); }
            catch (Throwable e) { return false; }
        }

        private void attach(SurfaceHolder holder, int w, int h) {
            if (w <= 0 || h <= 0) return;
            try {
                if (display != null && web != null && window != null && window.isShowing() && w == width && h == height) { display.setSurface(holder.getSurface()); return; }
                release();
                width = w; height = h;
                DisplayManager manager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
                int dpi = getResources().getDisplayMetrics().densityDpi;
                display = manager.createVirtualDisplay("forest-wallpaper", w, h, dpi, holder.getSurface(), 0);
                window = new Presentation(ForestWallpaperService.this, display.getDisplay());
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
                // Two read-only methods (the save text and its timestamp), reachable only by the bundled page.
                web.addJavascriptInterface(new ReadOnlyBridge(), "RidleyNative");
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
                    @Override public void onPageFinished(WebView v, String url) { loaded = true; sync(); }
                    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                        // The renderer was reclaimed: drop this view and build a fresh one the next time the surface is set.
                        release();
                        return true;
                    }
                });
                FrameLayout root = new FrameLayout(window.getContext());
                root.setBackgroundColor(Color.parseColor(PAPER));
                root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
                window.setContentView(root);
                window.setCancelable(false);
                // The hidden display must never take key focus or touches away from the home screen.
                window.getWindow().setFlags(WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE);
                window.show();
                web.loadUrl(ORIGIN + "wallpaper.html");
            } catch (Throwable e) {
                release();
                paintFailure(holder, e);
            }
        }
        private WebResourceResponse empty() { return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0])); }

        private void sync() {
            if (web == null) {
                // After a lost renderer the view is rebuilt when the home screen comes back.
                if (visible && width > 0 && getSurfaceHolder() != null && getSurfaceHolder().getSurface() != null && getSurfaceHolder().getSurface().isValid()) {
                    int w = width, h = height; width = 0; height = 0;
                    attach(getSurfaceHolder(), w, h);
                }
                return;
            }
            if (visible) web.onResume();
            if (loaded) web.evaluateJavascript("window.ForestWallpaper&&ForestWallpaper.show(" + visible + "," + (visible && saving()) + ")", null);
            if (!visible) web.onPause();
        }
        private void js(String code) { if (web != null && loaded) web.evaluateJavascript(code, null); }

        private void release() {
            loaded = false;
            if (web != null) {
                try { web.removeJavascriptInterface("RidleyNative"); web.stopLoading(); } catch (Throwable ignored) { }
            }
            if (window != null) { try { window.dismiss(); } catch (Throwable ignored) { } window = null; }
            if (web != null) { try { web.destroy(); } catch (Throwable ignored) { } web = null; }
            if (display != null) { try { display.release(); } catch (Throwable ignored) { } display = null; }
        }

        /** A test build aid: when the forest cannot be shown, say why on the wallpaper itself. */
        private void paintFailure(SurfaceHolder holder, Throwable e) {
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
        // The app opens where the wallpaper was looking: ask the page for its framing, hand it over, then launch.
        private void openApp() {
            if (web == null || !loaded) { launch(); return; }
            try {
                web.evaluateJavascript("window.ForestWallpaper?ForestWallpaper.view():null", new ValueCallback<String>() {
                    @Override public void onReceiveValue(String value) {
                        if (framing(value)) MainActivity.offerEntryView(value);
                        launch();
                    }
                });
            } catch (Throwable e) { launch(); }
        }
        /** Only a short flat object of numbers is passed on (centre, width, how far the fingers spread). */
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
                // The launcher's own intent: an app that is already open comes to the front instead of starting twice.
                Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
                if (launch == null) launch = new Intent(ForestWallpaperService.this, MainActivity.class);
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                startActivity(launch, ActivityOptions.makeCustomAnimation(ForestWallpaperService.this, android.R.anim.fade_in, android.R.anim.fade_out).toBundle());
            } catch (Throwable ignored) { }
        }
    }
}
