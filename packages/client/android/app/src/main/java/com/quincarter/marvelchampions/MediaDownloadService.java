package com.quincarter.marvelchampions;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * Keeps a media pack install (#1486, {@link MediaPacksPlugin}) alive while the player is in another app: a first-launch
 * download is about 1 GB, and Android's cached-app freezer stops the plain threads of an app in the background. A
 * foreground service of type `dataSync` keeps the process running, and its notification shows the progress with a
 * Cancel action. The download itself stays on the plugin's worker threads; the plugin starts this service when an
 * install starts and stops it when the last worker ends.
 *
 * On Android 13+ the notification needs the POST_NOTIFICATIONS permission: when the player refuses it the service still
 * runs, with no notification to see.
 */
public class MediaDownloadService extends Service {

    private static final String CHANNEL = "media-downloads";
    private static final int NOTIFICATION = 1486;
    private static final String ACTION_CANCEL = "com.quincarter.marvelchampions.media.CANCEL";
    /** The fewest milliseconds between two notification updates: the workers report four times a second each. */
    private static final long UPDATE_MS = 1000;

    private static final Handler main = new Handler(Looper.getMainLooper());
    /** The running service, touched only on the main thread. */
    private static MediaDownloadService instance;
    private static volatile int percent = 0;
    /** The notification title of the pack downloading now: card pictures, music or art. */
    private static volatile int title = R.string.media_download_cards;
    private static long lastUpdate = 0;

    /** Starts the service for an install that has packs to fetch. Called from the page's thread, while it is in view. */
    static void start(Context context) {
        percent = 0;
        title = R.string.media_download_cards;
        Context app = context.getApplicationContext();
        ContextCompat.startForegroundService(app, new Intent(app, MediaDownloadService.class));
    }

    /** The install's progress: the share of its bytes that arrived, and the folder of the pack downloading now. */
    static void progress(Context context, int share, String dir) {
        percent = Math.max(0, Math.min(100, share));
        title = dir.startsWith("music")
                ? R.string.media_download_music
                : dir.startsWith("art") ? R.string.media_download_art : R.string.media_download_cards;
        main.post(() -> {
            long now = System.currentTimeMillis();
            if (instance == null || now - lastUpdate < UPDATE_MS) return;
            lastUpdate = now;
            instance.show();
        });
    }

    /** The last worker ended: the notification goes and the service stops. */
    static void finished() {
        main.post(() -> {
            // A new install may have started since the last worker ended: its service stays.
            if (instance != null && !MediaPacksPlugin.isRunning()) instance.finish();
        });
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        lastStartId = startId;
        if (intent != null && ACTION_CANCEL.equals(intent.getAction())) {
            MediaPacksPlugin.cancelAll();
            // A Cancel from a notification left behind: no install to keep, so no service either.
            if (instance == null) stopSelf(startId);
            return START_NOT_STICKY;
        }
        instance = this;
        // startForegroundService needs this within seconds, whatever follows.
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC : 0;
        ServiceCompat.startForeground(this, NOTIFICATION, build(), type);
        // The install ended before the service got going (every pack failed at once): nothing to keep alive.
        if (!MediaPacksPlugin.isRunning()) finish();
        return START_NOT_STICKY;
    }

    /** Android 15 limits `dataSync` services to six hours a day: stop the downloads, keeping what arrived. */
    @Override
    public void onTimeout(int startId, int fgsType) {
        MediaPacksPlugin.cancelAll();
        finish();
    }

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /** The latest start, so `finish` never stops a service an install started after it. */
    private int lastStartId;

    private void finish() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        // Only if no install started the service again since: a Download tapped right after a Cancel keeps its service.
        if (stopSelfResult(lastStartId) && instance == this) instance = null;
    }

    /** Updates the notification, when the player lets the app show one. */
    private void show() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManagerCompat.from(this).notify(NOTIFICATION, build());
    }

    private Notification build() {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager != null) {
            // Low importance: a progress bar, no sound or pop-up.
            manager.createNotificationChannel(new NotificationChannel(
                    CHANNEL, getString(R.string.media_download_channel), NotificationManager.IMPORTANCE_LOW));
        }
        Intent cancel = new Intent(this, MediaDownloadService.class).setAction(ACTION_CANCEL);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent cancelIntent = PendingIntent.getService(this, 0, cancel, flags);
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent openIntent = open == null ? null : PendingIntent.getActivity(this, 0, open, flags);
        int share = percent;
        return new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle(getString(title))
                .setContentText(share + "%")
                .setProgress(100, share, false)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setCategory(NotificationCompat.CATEGORY_PROGRESS)
                .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
                .setContentIntent(openIntent)
                .addAction(0, getString(R.string.media_download_cancel), cancelIntent)
                .build();
    }
}
