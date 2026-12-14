package com.kaushik.qr8ed;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private boolean isPlaying = false;
    private boolean serviceRunning = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = getBridge().getWebView();
        WebSettings settings = webView.getSettings();

        // Custom user agent for mobile detection
        String ua = settings.getUserAgentString();
        settings.setUserAgentString(ua + " qr8ed/android");

        // Keep the WebView renderer alive when backgrounded
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            webView.setRendererPriorityPolicy(
                WebView.RENDERER_PRIORITY_IMPORTANT,
                false // don't bind to visible state
            );
        }

        // JavaScript bridge so the web player can tell native about playback state
        webView.addJavascriptInterface(new PlaybackBridge(), "QR8EDNative");
    }

    @Override
    public void onPause() {
        super.onPause();
        // Start foreground service to keep audio alive in background
        if (isPlaying) {
            startAudioService();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        stopAudioService();
    }

    @Override
    public void onDestroy() {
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
            // Ignore — may fail if app is restricted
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

    public class PlaybackBridge {
        @JavascriptInterface
        public void setPlaying(boolean playing) {
            isPlaying = playing;
            runOnUiThread(() -> {
                if (playing) {
                    startAudioService();
                } else {
                    stopAudioService();
                }
            });
        }
    }
}
