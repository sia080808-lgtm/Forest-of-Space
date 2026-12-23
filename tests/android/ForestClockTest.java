package com.ridleydesk.mobile;

import java.util.ArrayList;
import java.util.List;

/** Run with ForestSaveQueue on a JVM. Deliberately delay disk jobs past an app save. */
public final class ForestClockTest {
    private static void check(boolean condition) {
        if (!condition) throw new AssertionError();
    }

    public static void main(String[] args) {
        List<Runnable> jobs = new ArrayList<>();
        List<String> writes = new ArrayList<>();
        ForestSaveQueue q = new ForestSaveQueue(jobs::add);
        ForestSaveQueue.Writer disk = writes::add;
        Object app = new Object(), paper = new Object(), preview = new Object();
        q.claim(app);
        q.display(paper, true);
        check(!q.publish(paper, q.stamp(paper), "busy", disk));
        q.leave(app);
        String live = q.stamp(paper);
        check(!q.publish(preview, live, "preview", disk));
        for (int i = 1; i <= 7; i++) check(q.publish(paper, live, "tick" + i, disk));
        check(jobs.size() == 1);
        q.display(paper, true);
        check(q.stamp(paper).equals(live) && jobs.size() == 1);
        q.display(paper, false);
        check(jobs.size() == 2);
        check(!q.publish(paper, live, "hidden", disk));
        check("tick7".equals(q.claim(app)));
        check(q.save("app8", disk));
        q.committed();
        jobs.remove(1).run();
        jobs.remove(0).run();
        check(writes.size() == 1 && writes.get(0).equals("app8"));
        q.leave(app);
        q.display(paper, true);
        check(!q.publish(paper, live, "late", disk));
        check(q.publish(paper, q.stamp(paper), "tick9", disk));
        q.display(paper, false);
        jobs.remove(0).run();
        check(writes.get(1).equals("tick9"));
        check(q.claim(app).equals("tick9"));
        q.leave(preview);
        check(q.owns(app));
    }
}
