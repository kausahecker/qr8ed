package com.kaushik.qr8ed;

import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private boolean isPlaying = false;
    private boolean serviceRunning = false;
    private BroadcastReceiver mediaCommandReceiver;
    private BroadcastReceiver externalMediaReceiver;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = getBridge().getWebView();
        WebSettings settings = webView.getSettings();

        String ua = settings.getUserAgentString();
        settings.setUserAgentString(ua + " qr8ed/android");

        settings.setMediaPlaybackRequiresUserGesture(false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(
                WebView.RENDERER_PRIORITY_IMPORTANT, false
            );
        }

        webView.addJavascriptInterface(new PlaybackBridge(), "QR8EDNative");

        // Listen for media commands from the notification MediaSession
        mediaCommandReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String command = intent.getStringExtra("command");
                if (command == null) return;
                runOnUiThread(() -> {
                    WebView wv = getBridge().getWebView();
                    wv.evaluateJavascript(
                        "window.__qr8edMediaCommand && window.__qr8edMediaCommand('" + command + "')",
                        null
                    );
                });
            }
        };

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(mediaCommandReceiver,
                new IntentFilter("MEDIA_COMMAND"),
                Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(mediaCommandReceiver,
                new IntentFilter("MEDIA_COMMAND"));
        }

        // Listen for external media events from MediaListenerService
        externalMediaReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String type = intent.getStringExtra("type");
                String track = intent.getStringExtra("track");
                String artist = intent.getStringExtra("artist");
                String album = intent.getStringExtra("album");
                String pkg = intent.getStringExtra("package");
                long duration = intent.getLongExtra("duration", 0);
                boolean playing = intent.getBooleanExtra("playing", false);
                if (type == null || track == null) return;

                String safeTrack = escapeJs(track);
                String safeArtist = escapeJs(artist != null ? artist : "");
                String safeAlbum = escapeJs(album != null ? album : "");
                String safePkg = escapeJs(pkg != null ? pkg : "");

                String js = "window.__qr8edExternalMedia && window.__qr8edExternalMedia({" +
                    "type:'" + type + "'," +
                    "track:'" + safeTrack + "'," +
                    "artist:'" + safeArtist + "'," +
                    "album:'" + safeAlbum + "'," +
                    "pkg:'" + safePkg + "'," +
                    "duration:" + duration + "," +
                    "playing:" + playing +
                    "})";

                runOnUiThread(() -> {
                    WebView wv = getBridge().getWebView();
                    wv.evaluateJavascript(js, null);
                });
            }
        };

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(externalMediaReceiver,
                new IntentFilter("EXTERNAL_MEDIA_EVENT"),
                Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(externalMediaReceiver,
                new IntentFilter("EXTERNAL_MEDIA_EVENT"));
        }
    }

    private String escapeJs(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n").replace("\r", "");
    }

    @Override
    public void onPause() {
        super.onPause();
        if (isPlaying) {
            startAudioService();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        // Don't stop service on resume — let it keep running for notification controls
        checkNotificationListenerPermission();
    }

    private void checkNotificationListenerPermission() {
        String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        ComponentName cn = new ComponentName(this, MediaListenerService.class);
        boolean enabled = flat != null && flat.contains(cn.flattenToString());
        if (!enabled && !getSharedPreferences("qr8ed", MODE_PRIVATE).getBoolean("notif_dismissed", false)) {
            new AlertDialog.Builder(this)
                .setTitle("Enable Music Detection")
                .setMessage("Allow qr8ed to detect songs playing in Spotify and other apps?")
                .setPositiveButton("Enable", (d, w) -> {
                    startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                })
                .setNegativeButton("Not now", (d, w) -> {
                    getSharedPreferences("qr8ed", MODE_PRIVATE).edit()
                        .putBoolean("notif_dismissed", true).apply();
                })
                .show();
        }
    }

    @Override
    public void onDestroy() {
        if (mediaCommandReceiver != null) {
            unregisterReceiver(mediaCommandReceiver);
        }
        if (externalMediaReceiver != null) {
            unregisterReceiver(externalMediaReceiver);
        }
        stopAudioService();
        super.onDestroy();
    }

    private void startAudioService() {
        if (serviceRunning) return;
        try {
            Intent serviceIntent = new Intent(this, AudioService.class);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(serviceIntent);
            } else {
                startService(serviceIntent);
            }
            serviceRunning = true;
        } catch (Exception e) {
            // Ignore
        }
    }

    private void stopAudioService() {
        if (!serviceRunning) return;
        try {
            Intent serviceIntent = new Intent(this, AudioService.class);
            stopService(serviceIntent);
        } catch (Exception e) {
            // Ignore
        }
        serviceRunning = false;
    }

    private void updateServiceMetadata(String track, String artist, String album,
                                        String image, long position, long duration,
                                        boolean playing) {
        Intent intent = new Intent(this, AudioService.class);
        intent.setAction("UPDATE_METADATA");
        intent.putExtra("track", track);
        intent.putExtra("artist", artist);
        intent.putExtra("album", album);
        intent.putExtra("image", image);
        intent.putExtra("position", position);
        intent.putExtra("duration", duration);
        intent.putExtra("playing", playing);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(intent);
            } else {
                startService(intent);
            }
            serviceRunning = true;
        } catch (Exception e) {
            // Ignore
        }
    }

    private void updateServicePlayback(boolean playing, long position, long duration) {
        if (!serviceRunning) return;
        Intent intent = new Intent(this, AudioService.class);
        intent.setAction("UPDATE_PLAYBACK");
        intent.putExtra("playing", playing);
        intent.putExtra("position", position);
        intent.putExtra("duration", duration);
        try {
            startService(intent);
        } catch (Exception e) {
            // Ignore
        }
    }

    public class PlaybackBridge {
        @JavascriptInterface
        public void setPlaying(boolean playing) {
            isPlaying = playing;
            runOnUiThread(() -> {
                if (playing) {
                    startAudioService();
                } else {
                    // Don't stop service when paused — keep notification
                    updateServicePlayback(false, 0, 0);
                }
            });
        }

        @JavascriptInterface
        public void updateMetadata(String track, String artist, String album,
                                    String image, long positionMs, long durationMs,
                                    boolean playing) {
            isPlaying = playing;
            runOnUiThread(() -> {
                startAudioService();
                updateServiceMetadata(track, artist, album, image,
                    positionMs, durationMs, playing);
            });
        }

        @JavascriptInterface
        public void updatePosition(long positionMs, long durationMs, boolean playing) {
            isPlaying = playing;
            runOnUiThread(() -> {
                updateServicePlayback(playing, positionMs, durationMs);
            });
        }

        @JavascriptInterface
        public void stopPlayback() {
            isPlaying = false;
            runOnUiThread(() -> stopAudioService());
        }
    }
}
