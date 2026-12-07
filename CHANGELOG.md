# Changelog

All notable changes to qr8ed are documented here.

Each entry notes which clients it applies to: **Web** (qr8ed.com) and/or **Windows** (Device Connector desktop app).

---

## [1.0.0] - 2026-12-07

### Added

- **Landing page** with welcome hero and quick links — *Web*
- **Google authentication** (NextAuth JWT) — *Web*
- **Spotify integration** via client credentials flow — *Web*
  - Link Spotify username on Connections page
  - Import playlists by Spotify username
  - Spotify embed scraping for playlist tracks
  - Individual track API calls for album art and names
  - Now-playing widget with live polling
  - Paused and last-played zero state
  - Playback context display
- **Library** — *Web*
  - Playlist grid with infinite scroll
  - Add Playlist button (create custom or import from Spotify)
  - Spotify badge on imported playlist cards
  - A-Z and Tracks sort pills
  - Playlist detail page (dual-mode: custom DB / Spotify)
  - Playlist search bar
- **Custom playlists** — *Web*
  - Create playlists stored in Neon DB
  - Add/remove tracks with search modal
  - Editable playlist name, description, and image
  - Track management with drag ordering
- **Discover page** — *Web*
  - Full search (artists, albums, tracks)
  - Recently played history
  - Artist/album drill-down with track listings
- **Connections page** — *Web*
  - Spotify username linking
  - Windows app download link
- **Friends system** — *Web*
  - Friend requests (send/accept/decline)
  - Activity feed
  - User search
- **Activity tracking** — *Windows*
  - Auto-detects playing media and tracks on launch
  - Bundled into Device Connector (no separate setup)
- **Device Connector** — *Windows*
  - Electron desktop app with built-in activity tracker
  - System tray integration
  - Windows installer (NSIS) with desktop/start menu shortcuts
  - Download page on web for v1.0.0 release (*Web*)
- **Database** — *Web*
  - Prisma + Neon Postgres for users, playlists, tracks, friends
  - HTTP neon() driver (replaced WebSocket pool)
  - JWT-based auth helper

### Removed

- Spotify OAuth sign-in (replaced by client credentials)
- Steam connection
- Trakt integration
- Recommendation engine (replaced by recently played)
- API keys (Device Connector uses session auth directly)
