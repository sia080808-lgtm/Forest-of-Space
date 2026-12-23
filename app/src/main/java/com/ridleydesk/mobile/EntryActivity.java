package com.ridleydesk.mobile;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * 1.3.181 the way in from the wallpaper. Spreading two fingers on the home screen must lead straight into the same
 * view of the forest, with nothing shown in between.
 * Opening MainActivity directly cannot do that: the system covers a task that comes to the front with a starting
 * window, either the launch splash or a picture of the app's last screen. This activity never draws; its theme shows
 * the wallpaper and asks for no starting window, so the forest on the wallpaper simply stays on screen. It brings
 * MainActivity to the front inside the same task (no starting window is added for that) and is gone.
 * No lambdas (see MainActivity).
 */
public final class EntryActivity extends Activity {
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        try {
            // The launcher's own intent, so the task keeps one MainActivity whichever way it was opened.
            Intent main = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (main == null) main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setClass(this, MainActivity.class);
            main.setFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_NO_ANIMATION);
            startActivity(main);
            overridePendingTransition(0, 0);
        } catch (Throwable ignored) { }
        finish();
        overridePendingTransition(0, 0);
    }
}
