package com.ridleydesk.mobile;

import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.view.FrameMetrics;
import android.view.Window;
import android.webkit.WebView;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.ArrayList;

/** Captures Android window metrics only during a user-started diagnostic session. */
final class AndroidFrameTrace {
    private static final int MAX_FRAMES = 16000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private Session current;

    synchronized boolean start(Window window) {
        if (current != null) return false;
        final Session session = new Session(window);
        current = session;
        main.post(new Runnable() { @Override public void run() { session.attach(); } });
        return true;
    }

    String finish() {
        final Session session = stop();
        if (session == null) return "";
        try { return session.result(); }
        catch (JSONException e) { return ""; }
    }

    void close() { stop(); }

    private synchronized Session stop() {
        final Session session = current;
        if (session == null) return null;
        current = null;
        session.stopSamples();
        main.post(new Runnable() { @Override public void run() { session.detach(); } });
        return session;
    }

    private static final class Session implements Window.OnFrameMetricsAvailableListener {
        private final Window window;
        private final long start = System.nanoTime();
        private final HandlerThread thread = new HandlerThread("Forest window metrics");
        private final ArrayList<long[]> samples = new ArrayList<>();
        private boolean active = true, attached, registered;

        Session(Window window) { this.window = window; }

        synchronized void attach() {
            if (!active) return;
            thread.start();
            try {
                window.addOnFrameMetricsAvailableListener(this, new Handler(thread.getLooper()));
                attached = registered = true;
            } catch (RuntimeException e) {
                thread.quitSafely();
            }
        }

        synchronized void stopSamples() { active = false; }

        void detach() {
            if (!attached) return;
            try { window.removeOnFrameMetricsAvailableListener(this); }
            finally { thread.quitSafely(); attached = false; }
        }

        @Override public synchronized void onFrameMetricsAvailable(Window window, FrameMetrics frame, int dropped) {
            if (!active || samples.size() >= MAX_FRAMES) return;
            long sinceStart = frame.getMetric(FrameMetrics.INTENDED_VSYNC_TIMESTAMP) - start;
            if (sinceStart < 0) return;
            samples.add(new long[] {
                sinceStart, frame.getMetric(FrameMetrics.TOTAL_DURATION),
                frame.getMetric(FrameMetrics.DRAW_DURATION), frame.getMetric(FrameMetrics.SYNC_DURATION),
                frame.getMetric(FrameMetrics.COMMAND_ISSUE_DURATION), frame.getMetric(FrameMetrics.SWAP_BUFFERS_DURATION),
                Build.VERSION.SDK_INT >= 31 ? frame.getMetric(FrameMetrics.GPU_DURATION) : -1,
                Build.VERSION.SDK_INT >= 31 ? frame.getMetric(FrameMetrics.DEADLINE) : -1,
                dropped
            });
        }

        synchronized String result() throws JSONException {
            JSONObject report = new JSONObject();
            report.put("model", Build.MODEL);
            report.put("sdk", Build.VERSION.SDK_INT);
            PackageInfo webView = WebView.getCurrentWebViewPackage();
            if (webView != null) report.put("webView", webView.versionName);
            report.put("available", registered);
            report.put("columns", new JSONArray(new String[] {
                "intendedVsyncMs", "totalMs", "drawMs", "syncMs", "commandMs",
                "swapBuffersMs", "gpuMs", "deadlineMs", "droppedCallbacks"
            }));
            JSONArray rows = new JSONArray();
            for (long[] sample : samples) {
                JSONArray row = new JSONArray();
                for (int i = 0; i < sample.length - 1; i++) {
                    row.put(sample[i] < 0 ? -1 : Math.round(sample[i] / 100000.0) / 10.0);
                }
                row.put(sample[sample.length - 1]);
                rows.put(row);
            }
            report.put("windowFrames", rows);
            return report.toString();
        }
    }
}
