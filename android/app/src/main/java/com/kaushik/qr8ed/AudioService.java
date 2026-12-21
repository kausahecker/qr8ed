package com.kaushik.qr8ed;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;

import androidx.core.app.NotificationCompat;
import androidx.media.app.NotificationCompat.MediaStyle;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class AudioService extends Service {
    private static final String CHANNEL_ID = "qr8ed_audio";
    private static final int NOTIFICATION_ID = 1;

    private PowerManager.WakeLock wakeLock;
    private MediaSessionCompat mediaSession;
    private MediaPlayer silentPlayer;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;

    private String currentTrack = "qr8ed";
    private String currentArtist = "";
    private String currentAlbum = "";
    private String currentImageUrl = null;
    private Bitmap currentArtwork = null;
    private boolean isPlaying = true;
    private long currentPosition = 0;
    private long currentDuration = 0;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        acquireWakeLock();
        setupAudioFocus();
        setupMediaSession();
        startSilentAudio();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            if ("UPDATE_METADATA".equals(action)) {
                currentTrack = intent.getStringExtra("track");
                currentArtist = intent.getStringExtra("artist");
                currentAlbum = intent.getStringExtra("album");
                String imageUrl = intent.getStringExtra("image");
                currentPosition = intent.getLongExtra("position", 0);
                currentDuration = intent.getLongExtra("duration", 0);
                isPlaying = intent.getBooleanExtra("playing", true);

                if (imageUrl != null && !imageUrl.equals(currentImageUrl)) {
                    currentImageUrl = imageUrl;
                    loadArtworkAsync(imageUrl);
                }

                updateMediaSession();
                updateNotification();
                return START_STICKY;
            }
            if ("UPDATE_PLAYBACK".equals(action)) {
                isPlaying = intent.getBooleanExtra("playing", true);
                currentPosition = intent.getLongExtra("position", 0);
                currentDuration = intent.getLongExtra("duration", 0);
                updatePlaybackState();
                updateNotification();
                return START_STICKY;
            }
        }

        startForeground(NOTIFICATION_ID, buildNotification());
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        if (silentPlayer != null) {
            silentPlayer.stop();
            silentPlayer.release();
            silentPlayer = null;
        }
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
        }
        abandonAudioFocus();
        releaseWakeLock();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void setupAudioFocus() {
        audioManager = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build();
            focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(attrs)
                .setOnAudioFocusChangeListener(focus -> {})
                .build();
            audioManager.requestAudioFocus(focusRequest);
        } else {
            audioManager.requestAudioFocus(focus -> {},
                AudioManager.STREAM_MUSIC,
                AudioManager.AUDIOFOCUS_GAIN);
        }
    }

    private void abandonAudioFocus() {
        if (audioManager != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusRequest != null) {
                audioManager.abandonAudioFocusRequest(focusRequest);
            }
        }
    }

    private void setupMediaSession() {
        mediaSession = new MediaSessionCompat(this, "qr8ed");
        mediaSession.setActive(true);
        mediaSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                sendCommandToWebView("play");
            }
            @Override
            public void onPause() {
                sendCommandToWebView("pause");
            }
            @Override
            public void onSkipToNext() {
                sendCommandToWebView("next");
            }
            @Override
            public void onSkipToPrevious() {
                sendCommandToWebView("prev");
            }
            @Override
            public void onStop() {
                sendCommandToWebView("stop");
            }
            @Override
            public void onSeekTo(long pos) {
                sendCommandToWebView("seek:" + (pos / 1000));
            }
        });

        updateMediaSession();
    }

    private void sendCommandToWebView(String command) {
        Intent intent = new Intent("MEDIA_COMMAND");
        intent.putExtra("command", command);
        intent.setPackage(getPackageName());
        sendBroadcast(intent);
    }

    private void updateMediaSession() {
        if (mediaSession == null) return;

        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentTrack != null ? currentTrack : "qr8ed")
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, currentArtist != null ? currentArtist : "")
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, currentAlbum != null ? currentAlbum : "")
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, currentDuration);

        if (currentArtwork != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, currentArtwork);
        }

        mediaSession.setMetadata(metaBuilder.build());
        updatePlaybackState();
    }

    private void updatePlaybackState() {
        if (mediaSession == null) return;

        long actions = PlaybackStateCompat.ACTION_PLAY
            | PlaybackStateCompat.ACTION_PAUSE
            | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
            | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
            | PlaybackStateCompat.ACTION_STOP
            | PlaybackStateCompat.ACTION_SEEK_TO
            | PlaybackStateCompat.ACTION_PLAY_PAUSE;

        int state = isPlaying
            ? PlaybackStateCompat.STATE_PLAYING
            : PlaybackStateCompat.STATE_PAUSED;

        PlaybackStateCompat playbackState = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(state, currentPosition, isPlaying ? 1.0f : 0f)
            .build();

        mediaSession.setPlaybackState(playbackState);
    }

    private void startSilentAudio() {
        try {
            silentPlayer = MediaPlayer.create(this, R.raw.silence);
            if (silentPlayer != null) {
                silentPlayer.setLooping(true);
                silentPlayer.setVolume(0.01f, 0.01f);
                silentPlayer.start();
            }
        } catch (Exception e) {
            // Silent audio is best-effort — the service still runs
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Music Playback",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Shows when music is playing");
            channel.setShowBadge(false);
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification() {
        Intent intent = new Intent(this, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this, 0, intent, PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(currentTrack != null ? currentTrack : "qr8ed")
            .setContentText(currentArtist != null ? currentArtist : "Playing music")
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentIntent(pendingIntent)
            .setOngoing(isPlaying)
            .setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);

        if (currentArtwork != null) {
            builder.setLargeIcon(currentArtwork);
        }

        if (mediaSession != null) {
            builder.setStyle(new MediaStyle()
                .setMediaSession(mediaSession.getSessionToken())
                .setShowActionsInCompactView(0, 1, 2));

            builder.addAction(android.R.drawable.ic_media_previous, "Previous",
                buildMediaAction("prev"));

            if (isPlaying) {
                builder.addAction(android.R.drawable.ic_media_pause, "Pause",
                    buildMediaAction("pause"));
            } else {
                builder.addAction(android.R.drawable.ic_media_play, "Play",
                    buildMediaAction("play"));
            }

            builder.addAction(android.R.drawable.ic_media_next, "Next",
                buildMediaAction("next"));
        }

        return builder.build();
    }

    private PendingIntent buildMediaAction(String command) {
        Intent intent = new Intent("MEDIA_COMMAND");
        intent.putExtra("command", command);
        intent.setPackage(getPackageName());
        return PendingIntent.getBroadcast(this, command.hashCode(), intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void updateNotification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.notify(NOTIFICATION_ID, buildNotification());
        }
    }

    private void loadArtworkAsync(String imageUrl) {
        new Thread(() -> {
            try {
                URL url = new URL(imageUrl);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setDoInput(true);
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(5000);
                conn.connect();
                InputStream input = conn.getInputStream();
                Bitmap bitmap = BitmapFactory.decodeStream(input);
                input.close();
                conn.disconnect();
                if (bitmap != null) {
                    currentArtwork = bitmap;
                    updateMediaSession();
                    updateNotification();
                }
            } catch (Exception e) {
                // Ignore artwork loading failures
            }
        }).start();
    }

    private void acquireWakeLock() {
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "qr8ed::AudioWakeLock");
        wakeLock.acquire();
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
        }
    }
}
