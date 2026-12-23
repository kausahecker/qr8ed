package com.kaushik.qr8ed;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.MediaController;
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
    private long lastBroadcastTime = 0;
    private boolean connected = false;

    @Override
    public void onCreate() {
        super.onCreate();
        Log.d(TAG, "onCreate");
        handler = new Handler(Looper.getMainLooper());
        sessionManager = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
    }

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        connected = true;
        Log.d(TAG, "onListenerConnected — notification access granted, scanning sessions");

        ComponentName cn = new ComponentName(this, MediaListenerService.class);
        sessionsListener = controllers -> {
            Log.d(TAG, "onActiveSessionsChanged: " + (controllers != null ? controllers.size() : 0) + " sessions");
            if (controllers != null) {
                attachCallbacks(controllers);
            }
        };

        try {
            sessionManager.addOnActiveSessionsChangedListener(sessionsListener, cn);
            List<MediaController> controllers = sessionManager.getActiveSessions(cn);
            Log.d(TAG, "Initial scan: " + (controllers != null ? controllers.size() : 0) + " active sessions");
            if (controllers != null) {
                attachCallbacks(controllers);
            }
        } catch (SecurityException e) {
            Log.e(TAG, "SecurityException getting active sessions", e);
        }

        scrobbleChecker = new Runnable() {
            @Override
            public void run() {
                if (lastPlaying && lastTrack != null) {
                    if (!scrobbleSent) {
                        long elapsed = System.currentTimeMillis() - trackStartTime;
                        boolean halfPlayed = trackDuration > 0 && elapsed > (trackDuration / 2);
                        boolean fourMinutes = elapsed > 240_000;
                        if (halfPlayed || fourMinutes) {
                            scrobbleSent = true;
                            Log.d(TAG, "Scrobble triggered (checker): " + lastTrack + " by " + lastArtist);
                            broadcastToWebView("scrobble", lastTrack, lastArtist, lastAlbum, lastPackage, trackDuration, true);
                        }
                    }
                    // Re-broadcast every 5s for responsive position updates
                    long now = System.currentTimeMillis();
                    if (now - lastBroadcastTime > 5000) {
                        broadcastToWebView("media_playing", lastTrack, lastArtist, lastAlbum, lastPackage, trackDuration, true);
                    }
                }
                handler.postDelayed(this, 5000);
            }
        };
        handler.postDelayed(scrobbleChecker, 5000);
    }

    @Override
    public void onListenerDisconnected() {
        super.onListenerDisconnected();
        connected = false;
        Log.d(TAG, "onListenerDisconnected");
        cleanup();
    }

    @Override
    public void onDestroy() {
        Log.d(TAG, "onDestroy");
        cleanup();
        super.onDestroy();
    }

    private void cleanup() {
        if (scrobbleChecker != null && handler != null) {
            handler.removeCallbacks(scrobbleChecker);
        }
        if (sessionsListener != null && sessionManager != null) {
            sessionManager.removeOnActiveSessionsChangedListener(sessionsListener);
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        // Not used — we listen to media sessions, not notifications
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        // Not used
    }

    private void attachCallbacks(List<MediaController> controllers) {
        for (MediaController controller : controllers) {
            String pkg = controller.getPackageName();
            if (OWN_PACKAGE.equals(pkg)) continue;
            Log.d(TAG, "Attaching callback for: " + pkg);

            controller.registerCallback(new MediaController.Callback() {
                @Override
                public void onPlaybackStateChanged(PlaybackState state) {
                    if (state == null) return;
                    boolean playing = state.getState() == PlaybackState.STATE_PLAYING;
                    Log.d(TAG, "PlaybackStateChanged [" + pkg + "]: " + (playing ? "PLAYING" : "state=" + state.getState()));
                    handleStateChange(controller, playing);
                }

                @Override
                public void onMetadataChanged(MediaMetadata metadata) {
                    Log.d(TAG, "MetadataChanged [" + pkg + "]");
                    handleMetadataChange(controller, metadata);
                }
            }, handler);

            MediaMetadata meta = controller.getMetadata();
            PlaybackState state = controller.getPlaybackState();
            if (meta != null && state != null) {
                Log.d(TAG, "Initial state for " + pkg + ": " + state.getState());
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
            Log.d(TAG, "New track: " + track + " by " + artist + " [" + pkg + "] dur=" + duration + "ms");
            lastTrack = track;
            lastArtist = artist != null ? artist : "";
            lastAlbum = album;
            lastPackage = pkg;
            trackStartTime = System.currentTimeMillis();
            trackDuration = duration;
            scrobbleSent = false;
            lastPlaying = true;

            broadcastToWebView("media_detected", track, lastArtist, album, pkg, duration, true);
        }
    }

    private void handleStateChange(MediaController controller, boolean playing) {
        String pkg = controller.getPackageName();
        if (OWN_PACKAGE.equals(pkg)) return;

        // If a different app starts playing, adopt it immediately.
        // This handles the case where state fires before metadata (e.g. switching from qr8ed to Spotify).
        if (!safeEquals(pkg, lastPackage)) {
            if (playing) {
                // New app is playing — read its metadata and adopt it
                MediaMetadata meta = controller.getMetadata();
                if (meta != null) {
                    handleMetadataChange(controller, meta);
                }
            }
            // If the new app is paused and doesn't match lastPackage, ignore it
            if (!safeEquals(pkg, lastPackage)) return;
        }

        if (playing != lastPlaying) {
            lastPlaying = playing;
            Log.d(TAG, "State change: " + (playing ? "playing" : "paused") + " [" + pkg + "]");

            if (!playing && !scrobbleSent && lastTrack != null) {
                long elapsed = System.currentTimeMillis() - trackStartTime;
                boolean halfPlayed = trackDuration > 0 && elapsed > (trackDuration / 2);
                boolean fourMinutes = elapsed > 240_000;
                if (halfPlayed || fourMinutes) {
                    scrobbleSent = true;
                    Log.d(TAG, "Scrobble triggered (pause): " + lastTrack);
                    broadcastToWebView("scrobble", lastTrack, lastArtist, lastAlbum, pkg, trackDuration, false);
                }
            }

            broadcastToWebView(playing ? "media_playing" : "media_paused",
                    lastTrack, lastArtist, lastAlbum, pkg, trackDuration, playing);
        }

        if (playing && !scrobbleSent && lastTrack != null) {
            long elapsed = System.currentTimeMillis() - trackStartTime;
            boolean halfPlayed = trackDuration > 0 && elapsed > (trackDuration / 2);
            boolean fourMinutes = elapsed > 240_000;
            if (halfPlayed || fourMinutes) {
                scrobbleSent = true;
                Log.d(TAG, "Scrobble triggered (playing check): " + lastTrack);
                broadcastToWebView("scrobble", lastTrack, lastArtist, lastAlbum, lastPackage, trackDuration, true);
            }
        }
    }

    private long getActualPosition() {
        try {
            MediaSessionManager mgr = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            ComponentName cn = new ComponentName(this, MediaListenerService.class);
            List<MediaController> controllers = mgr.getActiveSessions(cn);
            if (controllers != null) {
                for (MediaController c : controllers) {
                    if (OWN_PACKAGE.equals(c.getPackageName())) continue;
                    PlaybackState state = c.getPlaybackState();
                    if (state != null) {
                        long pos = state.getPosition();
                        if (state.getState() == PlaybackState.STATE_PLAYING && state.getPlaybackSpeed() > 0) {
                            long elapsed = android.os.SystemClock.elapsedRealtime() - state.getLastPositionUpdateTime();
                            pos += (long)(elapsed * state.getPlaybackSpeed());
                        }
                        return pos;
                    }
                }
            }
        } catch (SecurityException e) { }
        long elapsed = (trackStartTime > 0) ? (System.currentTimeMillis() - trackStartTime) : 0;
        return Math.min(elapsed, trackDuration > 0 ? trackDuration : Long.MAX_VALUE);
    }

    private void broadcastToWebView(String type, String track, String artist,
                                     String album, String pkg, long duration, boolean playing) {
        long positionMs = getActualPosition();
        lastBroadcastTime = System.currentTimeMillis();
        Log.d(TAG, "Broadcasting: type=" + type + " track=" + track + " artist=" + artist + " pos=" + positionMs + "ms");
        Intent intent = new Intent("EXTERNAL_MEDIA_EVENT");
        intent.putExtra("type", type);
        intent.putExtra("track", track != null ? track : "");
        intent.putExtra("artist", artist != null ? artist : "");
        if (album != null) intent.putExtra("album", album);
        intent.putExtra("package", pkg != null ? pkg : "");
        intent.putExtra("duration", duration);
        intent.putExtra("position", positionMs);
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
