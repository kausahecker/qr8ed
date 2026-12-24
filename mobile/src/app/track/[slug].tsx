import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Image, ScrollView, ActivityIndicator, TouchableOpacity } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";
import SaveButton from "../../components/save-button";

type TrackData = {
  name: string;
  artist: string;
  release?: string;
  image?: string;
  duration_ms?: number;
  key?: string;
  bpm?: number;
  energy?: number;
  danceability?: number;
  genres?: string[];
};

type LyricsData = {
  lyrics?: string;
  syncedLyrics?: string;
};

export default function TrackScreen() {
  const { slug, track, artist } = useLocalSearchParams<{ slug: string; track?: string; artist?: string }>();
  const [data, setData] = useState<TrackData | null>(null);
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const d = await api<TrackData>(`/api/music/track/${slug}`);
        setData(d);
        const l = await api<LyricsData>(`/api/music/lyrics/${slug}`);
        setLyrics(l);
      } catch {}
      setLoading(false);
    }
    load();
  }, [slug]);

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator color={colors.accent} /></View>;
  }

  const displayName = data?.name ?? track ?? "Unknown";
  const displayArtist = data?.artist ?? artist ?? "Unknown";

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Hero */}
      <View style={styles.hero}>
        {data?.image ? (
          <Image source={{ uri: data.image }} style={styles.art} />
        ) : (
          <View style={[styles.art, styles.artPlaceholder]}>
            <Ionicons name="musical-note" size={48} color={colors.muted} />
          </View>
        )}
        <Text style={styles.trackName}>{displayName}</Text>
        <Text style={styles.trackArtist}>{displayArtist}</Text>
        {data?.release && <Text style={styles.trackRelease}>{data.release}</Text>}
        <SaveButton type="track" slug={slug!} name={displayName} artist={displayArtist} image={data?.image} />
      </View>

      {/* Audio Features */}
      {(data?.bpm || data?.key || data?.energy != null) && (
        <View style={styles.features}>
          {data.bpm && (
            <View style={styles.featureItem}>
              <Text style={styles.featureValue}>{Math.round(data.bpm)}</Text>
              <Text style={styles.featureLabel}>BPM</Text>
            </View>
          )}
          {data.key && (
            <View style={styles.featureItem}>
              <Text style={styles.featureValue}>{data.key}</Text>
              <Text style={styles.featureLabel}>Key</Text>
            </View>
          )}
          {data.energy != null && (
            <View style={styles.featureItem}>
              <Text style={styles.featureValue}>{Math.round(data.energy * 100)}%</Text>
              <Text style={styles.featureLabel}>Energy</Text>
            </View>
          )}
          {data.danceability != null && (
            <View style={styles.featureItem}>
              <Text style={styles.featureValue}>{Math.round(data.danceability * 100)}%</Text>
              <Text style={styles.featureLabel}>Dance</Text>
            </View>
          )}
        </View>
      )}

      {/* Genres */}
      {data?.genres && data.genres.length > 0 && (
        <View style={styles.genresSection}>
          <Text style={styles.sectionTitle}>Genres</Text>
          <View style={styles.genresRow}>
            {data.genres.map((g) => (
              <View key={g} style={styles.genrePill}>
                <Text style={styles.genreText}>{g}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Lyrics */}
      {(lyrics?.lyrics || lyrics?.syncedLyrics) && (
        <View style={styles.lyricsSection}>
          <Text style={styles.sectionTitle}>Lyrics</Text>
          <Text style={styles.lyricsText}>
            {lyrics.lyrics ?? lyrics.syncedLyrics?.replace(/\[\d+:\d+\.\d+\]\s*/g, "")}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 100 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  hero: { alignItems: "center", paddingTop: 100, paddingBottom: spacing.xl, paddingHorizontal: spacing.lg },
  art: { width: 200, height: 200, borderRadius: 12, marginBottom: spacing.lg },
  artPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  trackName: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.foreground, textAlign: "center" },
  trackArtist: { fontSize: fontSize.lg, color: colors.mutedForeground, marginTop: 4, textAlign: "center" },
  trackRelease: { fontSize: fontSize.md, color: colors.muted, marginTop: 2, textAlign: "center" },
  features: {
    flexDirection: "row", justifyContent: "space-around",
    marginHorizontal: spacing.lg, marginVertical: spacing.lg,
    paddingVertical: spacing.lg, backgroundColor: colors.surface,
    borderRadius: 12, borderWidth: 0.5, borderColor: colors.border,
  },
  featureItem: { alignItems: "center" },
  featureValue: { fontSize: fontSize.xl, fontWeight: "700", color: colors.foreground },
  featureLabel: { fontSize: fontSize.xs, color: colors.muted, marginTop: 2, textTransform: "uppercase", letterSpacing: 0.5 },
  genresSection: { paddingHorizontal: spacing.lg, marginTop: spacing.lg },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: spacing.sm },
  genresRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  genrePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 0.5, borderColor: colors.border },
  genreText: { fontSize: fontSize.sm, color: colors.mutedForeground },
  lyricsSection: { paddingHorizontal: spacing.lg, marginTop: spacing.xl },
  lyricsText: { fontSize: fontSize.md, color: colors.mutedForeground, lineHeight: 24 },
});
