import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Image, ScrollView, ActivityIndicator, TouchableOpacity } from "react-native";
import { useLocalSearchParams, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";

type PlaylistData = {
  id: string;
  name: string;
  image?: string;
  owner: string;
  description?: string;
  tracks: { id: string; name: string; artist: string; release?: string; image?: string; slug?: string }[];
};

export default function PlaylistScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<PlaylistData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const d = await api<PlaylistData>(`/api/playlists/${id}`);
        setData(d);
      } catch {}
      setLoading(false);
    }
    load();
  }, [id]);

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
            <Ionicons name="list" size={48} color={colors.muted} />
          </View>
        )}
        <Text style={styles.name}>{data?.name ?? "Playlist"}</Text>
        <Text style={styles.owner}>{data?.owner}</Text>
        <Text style={styles.meta}>{data?.tracks.length ?? 0} tracks</Text>
      </View>

      {/* Tracks */}
      {data?.tracks.map((t, i) => (
        <Link
          key={t.id ?? i}
          href={`/track/${t.slug ?? t.id}?track=${encodeURIComponent(t.name)}&artist=${encodeURIComponent(t.artist)}`}
          asChild
        >
          <TouchableOpacity style={styles.trackRow} activeOpacity={0.7}>
            {t.image ? (
              <Image source={{ uri: t.image }} style={styles.trackArt} />
            ) : (
              <View style={[styles.trackArt, styles.trackArtPlaceholder]}>
                <Ionicons name="musical-note" size={16} color={colors.muted} />
              </View>
            )}
            <View style={styles.trackInfo}>
              <Text style={styles.trackName} numberOfLines={1}>{t.name}</Text>
              <Text style={styles.trackArtist} numberOfLines={1}>{t.artist}</Text>
            </View>
          </TouchableOpacity>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 100 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  hero: { alignItems: "center", paddingTop: 100, paddingBottom: spacing.xl, paddingHorizontal: spacing.lg },
  art: { width: 180, height: 180, borderRadius: 12, marginBottom: spacing.lg },
  artPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  name: { fontSize: fontSize.xxl, fontWeight: "800", color: colors.foreground, textAlign: "center" },
  owner: { fontSize: fontSize.md, color: colors.mutedForeground, marginTop: 4 },
  meta: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  trackRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  trackArt: { width: 40, height: 40, borderRadius: 4 },
  trackArtPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  trackInfo: { flex: 1 },
  trackName: { fontSize: fontSize.md, fontWeight: "500", color: colors.foreground },
  trackArtist: { fontSize: fontSize.sm, color: colors.muted, marginTop: 1 },
});
