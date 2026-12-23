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

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

public class MediaListenerService extends NotificationListenerService {
    private static final String TAG = "MediaListener";
    private static final String OWN_PACKAGE = "com.kaushik.qr8ed";

    private MediaSessionManager sessionManager;
    private MediaSessionManager.OnActiveSessionsChangedListener sessionsListener;
    private Handler handler;

    // Track registered callbacks to avoid duplicates
    private final Map<String, MediaController.Callback> registeredCallbacks = new HashMap<>();
    private final Map<String, MediaController> registeredControllers = new HashMap<>();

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
        // Unregister all callbacks
        for (Map.Entry<String, MediaController.Callback> entry : registeredCallbacks.entrySet()) {
            MediaController controller = registeredControllers.get(entry.getKey());
            if (controller != null) {
                try { controller.unregisterCallback(entry.getValue()); } catch (Exception e) { }
            }
        }
        registeredCallbacks.clear();
        registeredControllers.clear();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) { }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) { }

    private void attachCallbacks(List<MediaController> controllers) {
        // Track which packages are still active
        Set<String> activePackages = new HashSet<>();

        for (MediaController controller : controllers) {
            String pkg = controller.getPackageName();
            if (OWN_PACKAGE.equals(pkg)) continue;
            activePackages.add(pkg);

            // Skip if already registered for this package
            if (registeredCallbacks.containsKey(pkg)) {
                Log.d(TAG, "Already tracking: " + pkg);
                // Update the controller reference (session token may have changed)
                registeredControllers.put(pkg, controller);
                continue;
            }

            Log.d(TAG, "Attaching callback for: " + pkg);

            MediaController.Callback callback = new MediaController.Callback() {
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
            };

            controller.registerCallback(callback, handler);
            registeredCallbacks.put(pkg, callback);
            registeredControllers.put(pkg, controller);

            // Process initial state
            MediaMetadata meta = controller.getMetadata();
            PlaybackState state = controller.getPlaybackState();
            if (meta != null && state != null) {
                Log.d(TAG, "Initial state for " + pkg + ": " + state.getState());
                handleMetadataChange(controller, meta);
                handleStateChange(controller, state.getState() == PlaybackState.STATE_PLAYING);
            }
        }

        // Unregister callbacks for sessions that are no longer active
        Set<String> toRemove = new HashSet<>();
        for (String pkg : registeredCallbacks.keySet()) {
            if (!activePackages.contains(pkg)) {
                Log.d(TAG, "Removing stale callback for: " + pkg);
                MediaController oldController = registeredControllers.get(pkg);
                MediaController.Callback oldCallback = registeredCallbacks.get(pkg);
                if (oldController != null && oldCallback != null) {
                    try { oldController.unregisterCallback(oldCallback); } catch (Exception e) { }
                }
                toRemove.add(pkg);
            }
        }
        for (String pkg : toRemove) {
            registeredCallbacks.remove(pkg);
            registeredControllers.remove(pkg);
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
            // Check actual playback state instead of assuming playing
            PlaybackState state = controller.getPlaybackState();
            boolean actuallyPlaying = state != null && state.getState() == PlaybackState.STATE_PLAYING;

            Log.d(TAG, "New track: " + track + " by " + artist + " [" + pkg + "] dur=" + duration + "ms playing=" + actuallyPlaying);
            lastTrack = track;
            lastArtist = artist != null ? artist : "";
            lastAlbum = album;
            lastPackage = pkg;
            trackStartTime = System.currentTimeMillis();
            trackDuration = duration;
            scrobbleSent = false;
            lastPlaying = actuallyPlaying;

            broadcastToWebView("media_detected", track, lastArtist, album, pkg, duration, actuallyPlaying);
        }
    }

    private void handleStateChange(MediaController controller, boolean playing) {
        String pkg = controller.getPackageName();
        if (OWN_PACKAGE.equals(pkg)) return;

        // If a different app starts playing, adopt it immediately
        if (!safeEquals(pkg, lastPackage)) {
            if (playing) {
                MediaMetadata meta = controller.getMetadata();
                if (meta != null) {
                    handleMetadataChange(controller, meta);
                }
            }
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
        // Get position specifically from the lastPackage's controller
        try {
            MediaController targetController = registeredControllers.get(lastPackage);
            if (targetController != null) {
                PlaybackState state = targetController.getPlaybackState();
                if (state != null) {
                    long pos = state.getPosition();
                    if (state.getState() == PlaybackState.STATE_PLAYING && state.getPlaybackSpeed() > 0) {
                        long elapsed = android.os.SystemClock.elapsedRealtime() - state.getLastPositionUpdateTime();
                        pos += (long)(elapsed * state.getPlaybackSpeed());
                    }
                    if (trackDuration > 0) pos = Math.min(pos, trackDuration);
                    return Math.max(0, pos);
                }
            }
            // Fallback: scan all sessions for the matching package
            MediaSessionManager mgr = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            ComponentName cn = new ComponentName(this, MediaListenerService.class);
            List<MediaController> controllers = mgr.getActiveSessions(cn);
            if (controllers != null) {
                for (MediaController c : controllers) {
                    if (!safeEquals(c.getPackageName(), lastPackage)) continue;
                    PlaybackState state = c.getPlaybackState();
                    if (state != null) {
                        long pos = state.getPosition();
                        if (state.getState() == PlaybackState.STATE_PLAYING && state.getPlaybackSpeed() > 0) {
                            long elapsed = android.os.SystemClock.elapsedRealtime() - state.getLastPositionUpdateTime();
                            pos += (long)(elapsed * state.getPlaybackSpeed());
                        }
                        if (trackDuration > 0) pos = Math.min(pos, trackDuration);
                        return Math.max(0, pos);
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
        Log.d(TAG, "Broadcasting: type=" + type + " track=" + track + " artist=" + artist + " pos=" + positionMs + "ms dur=" + duration + "ms");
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
