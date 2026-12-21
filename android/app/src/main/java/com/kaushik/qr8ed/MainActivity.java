package com.kaushik.qr8ed;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private boolean isPlaying = false;
    private boolean serviceRunning = false;
    private BroadcastReceiver mediaCommandReceiver;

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
    }

    @Override
    public void onDestroy() {
        if (mediaCommandReceiver != null) {
            unregisterReceiver(mediaCommandReceiver);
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
