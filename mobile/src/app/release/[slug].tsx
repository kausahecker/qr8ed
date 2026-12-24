import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Image, ScrollView, ActivityIndicator, TouchableOpacity } from "react-native";
import { useLocalSearchParams, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";
import SaveButton from "../../components/save-button";

type ReleaseData = {
  name: string;
  artist: string;
  image?: string;
  releaseDate?: string;
  totalTracks?: number;
  genres?: string[];
  tracks?: { id: string; name: string; artist: string; duration_ms?: number; slug?: string }[];
};

function formatDuration(ms: number) {
  const mins = Math.floor(ms / 60000);
  const secs = Math.floor((ms % 60000) / 1000);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export default function ReleaseScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [data, setData] = useState<ReleaseData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const d = await api<ReleaseData>(`/api/music/release/${slug}`);
        setData(d);
      } catch {}
      setLoading(false);
    }
    load();
  }, [slug]);

  if (loading) {
    return <View style={styles.centered}><ActivityIndicator color={colors.accent} /></View>;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        {data?.image ? (
          <Image source={{ uri: data.image }} style={styles.art} />
        ) : (
          <View style={[styles.art, styles.artPlaceholder]}>
            <Ionicons name="disc" size={48} color={colors.muted} />
          </View>
        )}
        <Text style={styles.releaseName}>{data?.name ?? slug}</Text>
        <Text style={styles.releaseArtist}>{data?.artist ?? "Unknown"}</Text>
        {data?.releaseDate && <Text style={styles.meta}>{data.releaseDate.slice(0, 4)} · {data.totalTracks ?? 0} tracks</Text>}
        <SaveButton type="release" slug={slug!} name={data?.name ?? slug!} artist={data?.artist} image={data?.image} />
      </View>

      {/* Track list */}
      {data?.tracks && data.tracks.length > 0 && (
        <View style={styles.tracksSection}>
          <Text style={styles.sectionTitle}>Tracks</Text>
          {data.tracks.map((t, i) => (
            <Link
              key={t.id}
              href={`/track/${t.slug ?? t.id}?track=${encodeURIComponent(t.name)}&artist=${encodeURIComponent(t.artist)}`}
              asChild
            >
              <TouchableOpacity style={styles.trackRow} activeOpacity={0.7}>
                <Text style={styles.trackNum}>{i + 1}</Text>
                <View style={styles.trackInfo}>
                  <Text style={styles.trackName} numberOfLines={1}>{t.name}</Text>
                  <Text style={styles.trackArtist} numberOfLines={1}>{t.artist}</Text>
                </View>
                {t.duration_ms && <Text style={styles.trackDuration}>{formatDuration(t.duration_ms)}</Text>}
              </TouchableOpacity>
            </Link>
          ))}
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
  releaseName: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.foreground, textAlign: "center" },
  releaseArtist: { fontSize: fontSize.lg, color: colors.mutedForeground, marginTop: 4 },
  meta: { fontSize: fontSize.sm, color: colors.muted, marginTop: 4 },
  tracksSection: { paddingHorizontal: spacing.lg, marginTop: spacing.xl },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: spacing.sm },
  trackRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 0.5, borderBottomColor: colors.border },
  trackNum: { width: 24, fontSize: fontSize.sm, color: colors.muted, textAlign: "center" },
  trackInfo: { flex: 1 },
  trackName: { fontSize: fontSize.md, fontWeight: "500", color: colors.foreground },
  trackArtist: { fontSize: fontSize.sm, color: colors.muted, marginTop: 1 },
  trackDuration: { fontSize: fontSize.sm, color: colors.muted },
});
