package com.ridleydesk.mobile;

import java.util.Arrays;

/** Run on a JVM alongside WallpaperHealth.java. All times are simulated uptime. */
public final class WallpaperHealthTest {
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError();
    }

    public static void main(String[] args) {
        WallpaperHealth loading = new WallpaperHealth(100, false);
        check(!loading.expired(30099) && loading.expired(30100)); // no onPageFinished
        for (int t = 100; t < 30100; t += 1000) loading.heard(0, t);
        check(loading.expired(30100)); // still answering, but no scene

        WallpaperHealth ready = new WallpaperHealth(0, false);
        for (int t = 1000; t < 13000; t += 1000) ready.heard(1, t);
        check(ready.idleReady == 12 && ready.expired(13000));
        WallpaperHealth live = new WallpaperHealth(80000, false);
        for (int t = 81000; t <= 101000; t += 5000) {
            check(!live.expired(t));
            live.pending = true;
            live.heard(2, t);
            check(live.drawing && !live.pending);
        }
        live.heard(1, 106000);
        check(!live.expired(108000)); // intentional app-entry pause
        live.heard(1, 112000);
        check(live.expired(113000)); // old frame must not extend deadline
        WallpaperHealth resumed = new WallpaperHealth(900000, true);
        WallpaperHealth stuck = new WallpaperHealth(900000, true);
        stuck.heard(1, 901000);
        check(!stuck.expired(904999) && stuck.expired(905000));
        check(!resumed.expired(900001) && !resumed.drawing);
        resumed.heard(2, 900100);
        resumed.pending = true;
        check(resumed.expired(912100)); // callback never arrives

        int[] sample = new int[16 * 24];
        Arrays.fill(sample, 0xfff7f4ec);
        check(WallpaperHealth.paper(sample));
        Arrays.fill(sample, 0xffffffff);
        check(WallpaperHealth.paper(sample));
        sample[300] = 0xfff3f5fa;
        check(!WallpaperHealth.paper(sample)); // snow with detail
        Arrays.fill(sample, 0xff222222);
        check(!WallpaperHealth.paper(sample));
        check(!live.blankAgain(true));
        check(!live.blankAgain(false));
        check(!live.blankAgain(true));
        check(live.blankAgain(true));
    }
}
