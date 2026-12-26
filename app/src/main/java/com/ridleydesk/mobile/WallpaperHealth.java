package com.ridleydesk.mobile;

/** One visible run. Time is monotonic, and no hidden time counts towards a stall. */
final class WallpaperHealth {
    private static final long LOAD_MS = 30000, STALL_MS = 12000, RESUME_MS = 5000;
    private long deadline;
    private int blanks;
    boolean pending, sampling, drawing;
    int idleReady;

    WallpaperHealth(long now, boolean returning) { deadline = now + (returning ? RESUME_MS : LOAD_MS); }

    boolean expired(long now) { return now >= deadline; }

    void heard(int status, long now) {
        pending = false;
        idleReady = status == 1 ? idleReady + 1 : 0;
        // A responsive page can be stuck loading, or have stopped completing frames.
        if (status == 2) {
            drawing = true;
            deadline = now + STALL_MS;
        } else if (status == 1) {
            deadline = Math.min(deadline, now + STALL_MS);
        }
    }

    // Only a uniformly bright paper/white image counts. Snow and mist still have detail.
    static boolean paper(int[] pixels) {
        int ref = pixels[0];
        int r = (ref >> 16) & 255, g = (ref >> 8) & 255, b = ref & 255;
        if (r < 230 || g < 230 || b < 225) return false;
        for (int c : pixels) {
            if (Math.abs(((c >> 16) & 255) - r) > 3 ||
                Math.abs(((c >> 8) & 255) - g) > 3 ||
                Math.abs((c & 255) - b) > 3) return false;
        }
        return true;
    }

    boolean blankAgain(boolean blank) {
        blanks = blank ? blanks + 1 : 0;
        return blanks >= 2;
    }
}
