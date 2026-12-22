package com.kaushik.qr8ed;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSession;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import java.util.List;

public class MediaListenerService extends NotificationListenerService {
    private static final String TAG = "MediaListener";
    private static final String OWN_PACKAGE = "com.kaushik.qr8ed";

    private MediaSessionManager sessionManager;
    private MediaSessionManager.OnActiveSessionsChangedListener sessionsListener;
    private Handler handler;

    private String lastTrack = null;
    private String lastArtist = null;
    private String lastAlbum = null;
    private String lastPackage = null;
    private boolean lastPlaying = false;
    private long trackStartTime = 0;
    private long trackDuration = 0;
    private boolean scrobbleSent = false;
    private Runnable scrobbleChecker;

    @Override
    public void onCreate() {
        super.onCreate();
        handler = new Handler(Looper.getMainLooper());
        sessionManager = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);

        ComponentName cn = new ComponentName(this, MediaListenerService.class);
        sessionsListener = controllers -> {
            if (controllers != null) {
                attachCallbacks(controllers);
            }
        };

        try {
            sessionManager.addOnActiveSessionsChangedListener(sessionsListener, cn);
            List<MediaController> controllers = sessionManager.getActiveSessions(cn);
            if (controllers != null) {
                attachCallbacks(controllers);
            }
        } catch (SecurityException e) {
            Log.e(TAG, "No notification listener permission", e);
        }

        scrobbleChecker = new Runnable() {
            @Override
            public void run() {
                if (lastPlaying && !scrobbleSent && lastTrack != null) {
                    long elapsed = System.currentTimeMillis() - trackStartTime;
                    boolean halfPlayed = trackDuration > 0 && elapsed > (trackDuration / 2);
                    boolean fourMinutes = elapsed > 240_000;
                    if (halfPlayed || fourMinutes) {
                        scrobbleSent = true;
                        broadcastToWebView("scrobble", lastTrack, lastArtist, lastAlbum, lastPackage, trackDuration, true);
                    }
                }
                handler.postDelayed(this, 5000);
            }
        };
        handler.postDelayed(scrobbleChecker, 5000);
    }

    @Override
    public void onDestroy() {
        if (scrobbleChecker != null) {
            handler.removeCallbacks(scrobbleChecker);
        }
        if (sessionsListener != null) {
            sessionManager.removeOnActiveSessionsChangedListener(sessionsListener);
        }
        super.onDestroy();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        // Required override — not used
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        // Required override — not used
    }

    private void attachCallbacks(List<MediaController> controllers) {
        for (MediaController controller : controllers) {
            if (OWN_PACKAGE.equals(controller.getPackageName())) continue;

            controller.registerCallback(new MediaController.Callback() {
                @Override
                public void onPlaybackStateChanged(PlaybackState state) {
                    if (state == null) return;
                    boolean playing = state.getState() == PlaybackState.STATE_PLAYING;
                    handleStateChange(controller, playing);
                }

                @Override
                public void onMetadataChanged(MediaMetadata metadata) {
                    handleMetadataChange(controller, metadata);
                }
            }, handler);

            // Check current state immediately
            MediaMetadata meta = controller.getMetadata();
            PlaybackState state = controller.getPlaybackState();
            if (meta != null && state != null) {
                handleMetadataChange(controller, meta);
                handleStateChange(controller, state.getState() == PlaybackState.STATE_PLAYING);
            }
        }
    }

    private void handleMetadataChange(MediaController controller, MediaMetadata metadata) {
        if (metadata == null) return;
        String pkg = controller.getPackageName();
        if (OWN_PACKAGE.equals(pkg)) return;

        String track = metadata.getString(MediaMetadata.METADATA_KEY_TITLE);
        String artist = metadata.getString(MediaMetadata.METADATA_KEY_ARTIST);
        if (artist == null) {
            artist = metadata.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
        }
        String album = metadata.getString(MediaMetadata.METADATA_KEY_ALBUM);
        long duration = metadata.getLong(MediaMetadata.METADATA_KEY_DURATION);

        if (track == null || track.isEmpty()) return;

        boolean isNewTrack = !track.equals(lastTrack) || !safeEquals(artist, lastArtist) || !safeEquals(pkg, lastPackage);

        if (isNewTrack) {
            lastTrack = track;
            lastArtist = artist != null ? artist : "";
            lastAlbum = album;
            lastPackage = pkg;
            trackStartTime = System.currentTimeMillis();
            trackDuration = duration;
            scrobbleSent = false;

            broadcastToWebView("media_detected", track, lastArtist, album, pkg, duration, true);
        }
    }

    private void handleStateChange(MediaController controller, boolean playing) {
        String pkg = controller.getPackageName();
        if (OWN_PACKAGE.equals(pkg)) return;
        if (!safeEquals(pkg, lastPackage)) return;

        if (playing != lastPlaying) {
            lastPlaying = playing;

            if (!playing && !scrobbleSent && lastTrack != null) {
                long elapsed = System.currentTimeMillis() - trackStartTime;
                boolean halfPlayed = trackDuration > 0 && elapsed > (trackDuration / 2);
                boolean fourMinutes = elapsed > 240_000;
                if (halfPlayed || fourMinutes) {
                    scrobbleSent = true;
                    broadcastToWebView("scrobble", lastTrack, lastArtist, null, pkg, trackDuration, false);
                }
            }

            broadcastToWebView(playing ? "media_playing" : "media_paused",
                    lastTrack, lastArtist, null, pkg, trackDuration, playing);
        }

        // Also check for scrobble while playing
        if (playing && !scrobbleSent && lastTrack != null) {
            long elapsed = System.currentTimeMillis() - trackStartTime;
            boolean halfPlayed = trackDuration > 0 && elapsed > (trackDuration / 2);
            boolean fourMinutes = elapsed > 240_000;
            if (halfPlayed || fourMinutes) {
                scrobbleSent = true;
                broadcastToWebView("scrobble", lastTrack, lastArtist, null, lastPackage, trackDuration, true);
            }
        }
    }

    private void broadcastToWebView(String type, String track, String artist,
                                     String album, String pkg, long duration, boolean playing) {
        Intent intent = new Intent("EXTERNAL_MEDIA_EVENT");
        intent.putExtra("type", type);
        intent.putExtra("track", track != null ? track : "");
        intent.putExtra("artist", artist != null ? artist : "");
        if (album != null) intent.putExtra("album", album);
        intent.putExtra("package", pkg != null ? pkg : "");
        intent.putExtra("duration", duration);
        intent.putExtra("playing", playing);
        intent.setPackage(getPackageName());
        sendBroadcast(intent);
    }

    private boolean safeEquals(String a, String b) {
        if (a == null && b == null) return true;
        if (a == null || b == null) return false;
        return a.equals(b);
    }
}
