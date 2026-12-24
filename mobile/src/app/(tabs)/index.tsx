import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
} from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";

type ActivityEntry = {
  id: string;
  track: string;
  artist: string;
  release: string | null;
  image: string | null;
  device: string | null;
  app: string | null;
  source: string;
  timestamp: string;
};

const SOURCE_LABELS: Record<string, string> = {
  "web-play": "qr8ed",
  "android-play": "qr8ed (Phone)",
  "windows-play": "qr8ed (Windows)",
  "windows-scrobble": "Desktop",
  "android-scrobble": "Phone",
  "device-connector": "Desktop",
  scrobbler: "API",
  web: "Web",
  youtube: "qr8ed",
};

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function DeviceIcon({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes("buds") || lower.includes("headphone") || lower.includes("airpod"))
    return <Ionicons name="headset" size={12} color={colors.muted} />;
  if (lower.includes("speaker") || lower.includes("jbl"))
    return <Ionicons name="volume-high" size={12} color={colors.muted} />;
  if (lower.includes("car"))
    return <Ionicons name="car" size={12} color={colors.muted} />;
  return <Ionicons name="radio" size={12} color={colors.muted} />;
}

export default function HomeScreen() {
  const [playing, setPlaying] = useState<ActivityEntry[]>([]);
  const [history, setHistory] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchActivity = useCallback(async () => {
    try {
      const d = await api<{ playing: ActivityEntry[]; history: ActivityEntry[] }>("/api/scrobble/activity");
      const nowPlaying = d.playing ?? [];
      setPlaying(nowPlaying);
      const seen = new Set(nowPlaying.map((p) => `${p.track.toLowerCase()}|${p.artist.toLowerCase()}`));
      const deduped = (d.history ?? []).filter((h) => {
        const key = `${h.track.toLowerCase()}|${h.artist.toLowerCase()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setHistory(deduped);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchActivity();
    const interval = setInterval(fetchActivity, 10000);
    return () => clearInterval(interval);
  }, [fetchActivity]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchActivity();
    setRefreshing(false);
  }, [fetchActivity]);

  const currentlyPlaying = playing[0] ?? null;
  const allEntries = [...(currentlyPlaying ? [currentlyPlaying] : []), ...history];

  function renderItem({ item, index }: { item: ActivityEntry; index: number }) {
    const isNowPlaying = currentlyPlaying && index === 0;
    return (
      <Link
        href={`/track/${encodeURIComponent(item.track.toLowerCase().replace(/\s+/g, "-"))}?track=${encodeURIComponent(item.track)}&artist=${encodeURIComponent(item.artist)}`}
        asChild
      >
        <TouchableOpacity style={styles.trackRow} activeOpacity={0.7}>
          <View style={styles.artContainer}>
            {item.image ? (
              <Image source={{ uri: item.image }} style={styles.art} />
            ) : (
              <View style={[styles.art, styles.artPlaceholder]}>
                <Ionicons name="musical-note" size={20} color={colors.muted} />
              </View>
            )}
            {isNowPlaying && (
              <View style={styles.nowPlayingBadge}>
                <View style={[styles.dot, { backgroundColor: colors.spotify }]} />
              </View>
            )}
          </View>
          <View style={styles.trackInfo}>
            <Text style={styles.trackName} numberOfLines={1}>{item.track}</Text>
            <Text style={styles.trackArtist} numberOfLines={1}>{item.artist}</Text>
            <View style={styles.trackMeta}>
              {isNowPlaying ? (
                <Text style={[styles.metaText, { color: colors.spotify }]}>Now Playing</Text>
              ) : (
                <Text style={styles.metaText}>{timeAgo(item.timestamp)}</Text>
              )}
              {item.source && (
                <Text style={styles.metaText}>{SOURCE_LABELS[item.source] ?? item.source}</Text>
              )}
              {item.device && (
                <View style={styles.deviceRow}>
                  <DeviceIcon name={item.device} />
                  <Text style={styles.metaText}>{item.device}</Text>
                </View>
              )}
            </View>
          </View>
        </TouchableOpacity>
      </Link>
    );
  }

  return (
    <View style={styles.container}>
      {/* Now Playing Hero */}
      {currentlyPlaying && (
        <View style={styles.hero}>
          <View style={styles.heroArtContainer}>
            {currentlyPlaying.image ? (
              <Image source={{ uri: currentlyPlaying.image }} style={styles.heroArt} />
            ) : (
              <View style={[styles.heroArt, styles.artPlaceholder]}>
                <Ionicons name="musical-note" size={32} color={colors.muted} />
              </View>
            )}
          </View>
          <View style={styles.heroInfo}>
            <View style={styles.nowPlayingLabel}>
              <View style={[styles.dot, { backgroundColor: colors.spotify }]} />
              <Text style={styles.nowPlayingText}>Now Playing</Text>
            </View>
            <Text style={styles.heroTrack} numberOfLines={1}>{currentlyPlaying.track}</Text>
            <Text style={styles.heroArtist} numberOfLines={1}>{currentlyPlaying.artist}</Text>
            {currentlyPlaying.release && (
              <Text style={styles.heroRelease} numberOfLines={1}>{currentlyPlaying.release}</Text>
            )}
          </View>
        </View>
      )}

      {/* Activity List */}
      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => renderItem({ item, index: currentlyPlaying ? index + 1 : index })}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          history.length > 0 ? (
            <Text style={styles.sectionTitle}>Recent Activity</Text>
          ) : undefined
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Ionicons name="musical-notes" size={48} color={colors.muted} />
              <Text style={styles.emptyText}>No recent activity</Text>
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.lg,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
  },
  heroArtContainer: { position: "relative" },
  heroArt: { width: 80, height: 80, borderRadius: 8 },
  heroInfo: { flex: 1 },
  nowPlayingLabel: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  nowPlayingText: { fontSize: fontSize.xs, fontWeight: "700", color: colors.spotify, textTransform: "uppercase", letterSpacing: 1 },
  heroTrack: { fontSize: fontSize.xl, fontWeight: "700", color: colors.foreground },
  heroArtist: { fontSize: fontSize.md, color: colors.mutedForeground, marginTop: 2 },
  heroRelease: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  list: { paddingBottom: 100 },
  trackRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  artContainer: { position: "relative" },
  art: { width: 48, height: 48, borderRadius: 6 },
  artPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  nowPlayingBadge: { position: "absolute", top: -2, right: -2 },
  trackInfo: { flex: 1 },
  trackName: { fontSize: fontSize.md, fontWeight: "600", color: colors.foreground },
  trackArtist: { fontSize: fontSize.sm, color: colors.mutedForeground, marginTop: 1 },
  trackMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 4 },
  metaText: { fontSize: fontSize.xs, color: colors.muted },
  deviceRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 80 },
  emptyText: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.md },
});
