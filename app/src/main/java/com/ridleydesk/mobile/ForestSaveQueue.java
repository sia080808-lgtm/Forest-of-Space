package com.ridleydesk.mobile;

import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicLong;

/** Serializes saves and lets routine checkpoints finish outside the WebView bridge. */
final class ForestSaveQueue {
    interface Writer { boolean write(String json); }
    interface Completion { void finished(boolean saved); }

    private final Executor worker;
    private final AtomicLong submitted = new AtomicLong();
    private long durable;

    ForestSaveQueue(Executor worker) { this.worker = worker; }

    synchronized boolean save(String json, Writer writer) {
        return persist(submitted.incrementAndGet(), json, writer);
    }

    void enqueue(final String json, final Writer writer, final Completion completion) {
        final long sequence = submitted.incrementAndGet();
        worker.execute(new Runnable() {
            @Override public void run() {
                completion.finished(persist(sequence, json, writer));
            }
        });
    }

    private synchronized boolean persist(long sequence, String json, Writer writer) {
        // A later successful foreground save includes or replaces this checkpoint.
        if (sequence <= durable) return true;
        if (!writer.write(json)) return false;
        durable = sequence;
        return true;
    }

    // All ownership changes, checkpoint writes and foreground reads share this monitor.
    // Keep only an opaque identity, never an Activity or a WebView.
    private Object app, surface;
    private long generation;
    private String latest;
    private Writer disk;
    private int unsaved;

    synchronized String claim(Object id) {
        app = id;
        generation++;
        return latest;
    }

    synchronized boolean owns(Object id) { return app == id; }

    synchronized void leave(Object id) {
        if (app == id) { app = null; generation++; }
    }

    synchronized void committed() {
        latest = null;
        disk = null;
        unsaved = 0;
    }

    synchronized String snapshot() { return latest; }

    synchronized void display(Object id, boolean live) {
        // Size changes on the same visible surface do not hand off ownership.
        if (live == (surface == id)) return;
        flush();
        surface = live ? id : null;
        generation++;
    }

    synchronized String stamp(Object id) {
        return (surface != id ? "preview:" : app != null ? "busy:" : "live:") + generation;
    }

    synchronized boolean publish(Object id, String expected, String json, Writer writer) {
        if (surface != id || app != null || !stamp(id).equals(expected)) return false;
        latest = json;
        disk = writer;
        if (++unsaved >= 5) flush();
        return true;
    }

    private void flush() {
        if (unsaved == 0) return;
        unsaved = 0;
        final Writer target = disk;
        enqueue(latest, target, new Completion() {
            @Override public void finished(boolean saved) {
                synchronized (ForestSaveQueue.this) {
                    if (!saved && disk == target) unsaved = 5;
                }
            }
        });
    }
}
