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
}
