package com.kaushik.qr8ed;

import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.media.AudioDeviceInfo;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.service.notification.NotificationListenerService;
import android.util.Log;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

import java.util.List;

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

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage msg) {
                Log.d("WebConsole", msg.message());
                return true;
            }
        });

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
                long position = intent.getLongExtra("position", 0);
                boolean playing = intent.getBooleanExtra("playing", false);
                Log.d("MediaListener", "Receiver got: type=" + type + " track=" + track);
                if (type == null || track == null) return;

                String safeTrack = escapeJs(track);
                String safeArtist = escapeJs(artist != null ? artist : "");
                String safeAlbum = escapeJs(album != null ? album : "");
                String safePkg = escapeJs(pkg != null ? pkg : "");

                String js = "(function(){" +
                    "var h=window.__qr8edExternalMedia;" +
                    "if(!h){console.log('[qr8ed-bridge] handler NOT found');return 'no_handler';}" +
                    "console.log('[qr8ed-bridge] calling handler: " + type + " " + safeTrack + "');" +
                    "h({type:'" + type + "'," +
                    "track:'" + safeTrack + "'," +
                    "artist:'" + safeArtist + "'," +
                    "album:'" + safeAlbum + "'," +
                    "pkg:'" + safePkg + "'," +
                    "duration:" + duration + "," +
                    "position:" + position + "," +
                    "playing:" + playing +
                    "});return 'ok';})()";

                runOnUiThread(() -> {
                    WebView wv = getBridge().getWebView();
                    wv.evaluateJavascript(js, result -> {
                        Log.d("MediaListener", "JS eval result: " + result + " for " + type + " " + track);
                    });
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
        android.content.SharedPreferences prefs = getSharedPreferences("qr8ed", MODE_PRIVATE);
        if (prefs.getBoolean("app_installed", false)) {
            checkNotificationListenerPermission();
            requestBatteryOptimizationExemption();
        } else {
            prefs.edit().putBoolean("app_installed", true).apply();
        }
        // Push current external media state to WebView — immediately + delayed for WebView load
        pushCurrentMediaToWebView();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this::pushCurrentMediaToWebView, 3000);
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this::pushCurrentMediaToWebView, 8000);
    }

    private void requestBatteryOptimizationExemption() {
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm == null || pm.isIgnoringBatteryOptimizations(getPackageName())) return;
        if (getSharedPreferences("qr8ed", MODE_PRIVATE).getBoolean("battery_opt_asked", false)) return;
        getSharedPreferences("qr8ed", MODE_PRIVATE).edit().putBoolean("battery_opt_asked", true).apply();
        Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
        intent.setData(Uri.parse("package:" + getPackageName()));
        try {
            startActivity(intent);
        } catch (Exception e) {
            Log.d("qr8ed", "Could not request battery optimization exemption", e);
        }
    }

    private void pushCurrentMediaToWebView() {
        try {
            MediaSessionManager mgr = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            ComponentName cn = new ComponentName(this, MediaListenerService.class);
            List<MediaController> controllers = mgr.getActiveSessions(cn);
            if (controllers == null) return;
            for (MediaController c : controllers) {
                if (getPackageName().equals(c.getPackageName())) continue;
                android.media.MediaMetadata meta = c.getMetadata();
                PlaybackState state = c.getPlaybackState();
                if (meta == null || state == null) continue;
                String track = meta.getString(android.media.MediaMetadata.METADATA_KEY_TITLE);
                String artist = meta.getString(android.media.MediaMetadata.METADATA_KEY_ARTIST);
                if (artist == null) artist = meta.getString(android.media.MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
                String album = meta.getString(android.media.MediaMetadata.METADATA_KEY_ALBUM);
                long duration = meta.getLong(android.media.MediaMetadata.METADATA_KEY_DURATION);
                boolean playing = state.getState() == PlaybackState.STATE_PLAYING;
                if (track == null || track.isEmpty()) continue;

                String safeTrack = escapeJs(track);
                String safeArtist = escapeJs(artist != null ? artist : "");
                String safeAlbum = escapeJs(album != null ? album : "");
                String safePkg = escapeJs(c.getPackageName());
                String type = playing ? "media_playing" : "media_paused";

                long positionMs = 0;
                if (state.getState() == PlaybackState.STATE_PLAYING && state.getPlaybackSpeed() > 0) {
                    positionMs = state.getPosition() +
                        (long)((android.os.SystemClock.elapsedRealtime() - state.getLastPositionUpdateTime()) * state.getPlaybackSpeed());
                } else {
                    positionMs = state.getPosition();
                }

                final long pos = positionMs;
                String js = "(function(){" +
                    "var h=window.__qr8edExternalMedia;" +
                    "if(!h){console.log('[qr8ed-bridge] push handler NOT found');return 'no_handler';}" +
                    "console.log('[qr8ed-bridge] push: " + type + " " + safeTrack + "');" +
                    "h({type:'" + type + "'," +
                    "track:'" + safeTrack + "'," +
                    "artist:'" + safeArtist + "'," +
                    "album:'" + safeAlbum + "'," +
                    "pkg:'" + safePkg + "'," +
                    "duration:" + duration + "," +
                    "position:" + pos + "," +
                    "playing:" + playing +
                    "});return 'ok';})()";
                runOnUiThread(() -> {
                    WebView wv = getBridge().getWebView();
                    wv.evaluateJavascript(js, result -> {
                        Log.d("MediaListener", "Push JS eval: " + result + " for " + type + " " + track);
                    });
                });
                break; // Only push the first external session
            }
        } catch (SecurityException e) {
            Log.d("MediaListener", "No permission to read media sessions on resume");
        }
    }

    private void checkNotificationListenerPermission() {
        String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        ComponentName cn = new ComponentName(this, MediaListenerService.class);
        boolean enabled = flat != null && flat.contains(cn.flattenToString());
        if (enabled) {
            // Permission granted — ensure the service is bound
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                NotificationListenerService.requestRebind(cn);
            }
            return;
        }
        if (!getSharedPreferences("qr8ed", MODE_PRIVATE).getBoolean("notif_dismissed", false)) {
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

    private MediaController findExternalController() {
        try {
            MediaSessionManager mgr = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            ComponentName cn = new ComponentName(this, MediaListenerService.class);
            List<MediaController> controllers = mgr.getActiveSessions(cn);
            if (controllers != null) {
                for (MediaController c : controllers) {
                    if (!getPackageName().equals(c.getPackageName())) return c;
                }
            }
        } catch (SecurityException e) {
            Log.e("MediaListener", "No permission for media sessions", e);
        }
        return null;
    }

    public class PlaybackBridge {
        @JavascriptInterface
        public void externalMediaControl(String action) {
            Log.d("MediaListener", "externalMediaControl called: " + action);
            MediaController controller = findExternalController();
            if (controller == null) {
                Log.d("MediaListener", "No external controller found");
                return;
            }
            MediaController.TransportControls tc = controller.getTransportControls();
            switch (action) {
                case "playpause":
                    PlaybackState state = controller.getPlaybackState();
                    if (state != null && state.getState() == PlaybackState.STATE_PLAYING) {
                        tc.pause();
                    } else {
                        tc.play();
                    }
                    break;
                case "next": tc.skipToNext(); break;
                case "prev": tc.skipToPrevious(); break;
            }
        }

        @JavascriptInterface
        public void externalMediaSeek(long positionMs) {
            Log.d("MediaListener", "externalMediaSeek called: " + positionMs + "ms");
            MediaController controller = findExternalController();
            if (controller == null) return;
            controller.getTransportControls().seekTo(positionMs);
        }

        @JavascriptInterface
        public void externalMediaVolume(int percent) {
            Log.d("MediaListener", "externalMediaVolume called: " + percent + "%");
            MediaController controller = findExternalController();
            if (controller == null) return;
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            int maxVol = am.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC);
            int targetVol = Math.round(percent * maxVol / 100f);
            am.setStreamVolume(android.media.AudioManager.STREAM_MUSIC, targetVol, 0);
        }

        @JavascriptInterface
        public int getVolume() {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return -1;
            int cur = am.getStreamVolume(android.media.AudioManager.STREAM_MUSIC);
            int max = am.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC);
            return max > 0 ? Math.round(cur * 100f / max) : -1;
        }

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

        @JavascriptInterface
        public String getDeviceName() {
            String manufacturer = Build.MANUFACTURER;
            String model = Build.MODEL;
            if (model.toLowerCase().startsWith(manufacturer.toLowerCase())) {
                return model.substring(0, 1).toUpperCase() + model.substring(1);
            }
            return manufacturer.substring(0, 1).toUpperCase() + manufacturer.substring(1) + " " + model;
        }

        @JavascriptInterface
        public String getActiveAudioDevice() {
            android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return "{}";

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                AudioDeviceInfo[] devices = am.getDevices(android.media.AudioManager.GET_DEVICES_OUTPUTS);
                AudioDeviceInfo active = null;
                for (AudioDeviceInfo d : devices) {
                    int type = d.getType();
                    if (type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                        type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
                        type == AudioDeviceInfo.TYPE_BLE_HEADSET ||
                        type == AudioDeviceInfo.TYPE_BLE_SPEAKER) {
                        active = d;
                        break;
                    }
                    if (type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
                        type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
                        type == AudioDeviceInfo.TYPE_USB_HEADSET ||
                        type == AudioDeviceInfo.TYPE_USB_DEVICE) {
                        active = d;
                    }
                }
                if (active == null) {
                    for (AudioDeviceInfo d : devices) {
                        if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                            active = d;
                            break;
                        }
                    }
                }
                if (active != null) {
                    String name = active.getProductName() != null ? active.getProductName().toString() : "Speaker";
                    String deviceType = getDeviceTypeString(active.getType());
                    boolean isBluetooth = active.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                        active.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
                        active.getType() == AudioDeviceInfo.TYPE_BLE_HEADSET ||
                        active.getType() == AudioDeviceInfo.TYPE_BLE_SPEAKER;
                    String mac = isBluetooth ? getBluetoothMac(name) : "local-" + active.getId();
                    return "{\"mac\":\"" + escapeJs(mac) + "\",\"name\":\"" + escapeJs(name) +
                        "\",\"deviceType\":\"" + deviceType + "\",\"icon\":\"" +
                        (deviceType.equals("speaker") ? "\uD83D\uDD0A" : "\uD83C\uDFA7") +
                        "\",\"isBluetooth\":" + isBluetooth + "}";
                }
            }
            return "{\"mac\":\"builtin-speaker\",\"name\":\"Phone Speaker\",\"deviceType\":\"speaker\",\"icon\":\"\uD83D\uDD0A\",\"isBluetooth\":false}";
        }

        private String getDeviceTypeString(int type) {
            switch (type) {
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
                case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
                    return "headphones";
                case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
                case AudioDeviceInfo.TYPE_USB_HEADSET:
                    return "headphones";
                case AudioDeviceInfo.TYPE_USB_DEVICE:
                    return "audio";
                case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER:
                    return "speaker";
                default:
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                        if (type == AudioDeviceInfo.TYPE_BLE_HEADSET) return "headphones";
                        if (type == AudioDeviceInfo.TYPE_BLE_SPEAKER) return "speaker";
                    }
                    return "audio";
            }
        }

        private String getBluetoothMac(String deviceName) {
            try {
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter != null) {
                    for (BluetoothDevice d : adapter.getBondedDevices()) {
                        if (d.getName() != null && d.getName().equals(deviceName)) {
                            return d.getAddress();
                        }
                    }
                }
            } catch (SecurityException e) {
                Log.d("qr8ed", "No Bluetooth permission for MAC lookup");
            }
            return "bt-" + deviceName.hashCode();
        }
    }
}
