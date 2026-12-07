# qr8ed Scrobbler

A lightweight Windows tray app that detects what you're listening to and sends it to qr8ed.

Works with any media player — Spotify, Apple Music, YouTube, VLC, and anything else that shows in Windows media controls.

## Setup

1. Go to [qr8ed.vercel.app/connections](https://qr8ed.vercel.app/connections) and generate an API key
2. Run `setup.bat` (or `pip install -r requirements.txt` then `python scrobbler.py`)
3. Enter your API key when prompted
4. The tray icon appears — it's now scrobbling

## How it works

The scrobbler reads the currently playing track from Windows' system media controls (the same overlay that appears when you press media keys). Every 5 seconds it checks for a new track and sends it to your qr8ed account.

## Configuration

Config is saved to `~/.qr8ed-scrobbler.json`. Right-click the tray icon and select "Configure" to change settings.
