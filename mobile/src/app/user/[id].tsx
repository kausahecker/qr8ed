import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Image, ScrollView, ActivityIndicator, TouchableOpacity, FlatList } from "react-native";
import { useLocalSearchParams, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";

type UserData = {
  id: string;
  name: string | null;
  image: string | null;
  scrobbleCount?: number;
  topTracks?: { name: string; artist: string; image?: string; slug?: string; count: number }[];
  topArtists?: { name: string; image?: string; slug?: string; count: number }[];
  recentTracks?: { name: string; artist: string; image?: string; slug?: string; timestamp: string }[];
};

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const d = await api<UserData>(`/api/users/${id}`);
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
          <Image source={{ uri: data.image }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Ionicons name="person" size={48} color={colors.muted} />
          </View>
        )}
        <Text style={styles.name}>{data?.name ?? "User"}</Text>
        {data?.scrobbleCount != null && (
          <Text style={styles.meta}>{data.scrobbleCount.toLocaleString()} scrobbles</Text>
        )}
      </View>

      {/* Top Tracks */}
      {data?.topTracks && data.topTracks.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Top Tracks</Text>
          {data.topTracks.slice(0, 10).map((t, i) => (
            <Link
              key={i}
              href={`/track/${t.slug ?? t.name.toLowerCase().replace(/\s+/g, "-")}?track=${encodeURIComponent(t.name)}&artist=${encodeURIComponent(t.artist)}`}
              asChild
            >
              <TouchableOpacity style={styles.trackRow} activeOpacity={0.7}>
                <Text style={styles.rank}>{i + 1}</Text>
                {t.image ? (
                  <Image source={{ uri: t.image }} style={styles.trackArt} />
                ) : (
                  <View style={[styles.trackArt, styles.trackArtPlaceholder]}>
                    <Ionicons name="musical-note" size={14} color={colors.muted} />
                  </View>
                )}
                <View style={styles.trackInfo}>
                  <Text style={styles.trackName} numberOfLines={1}>{t.name}</Text>
                  <Text style={styles.trackArtist} numberOfLines={1}>{t.artist}</Text>
                </View>
                <Text style={styles.playCount}>{t.count}×</Text>
              </TouchableOpacity>
            </Link>
          ))}
        </View>
      )}

      {/* Top Artists */}
      {data?.topArtists && data.topArtists.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Top Artists</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.artistsRow}>
            {data.topArtists.slice(0, 10).map((a, i) => (
              <Link key={i} href={`/artist/${a.slug ?? a.name.toLowerCase().replace(/\s+/g, "-")}`} asChild>
                <TouchableOpacity style={styles.artistItem} activeOpacity={0.7}>
                  {a.image ? (
                    <Image source={{ uri: a.image }} style={styles.artistAvatar} />
                  ) : (
                    <View style={[styles.artistAvatar, styles.avatarPlaceholder]}>
                      <Ionicons name="person" size={20} color={colors.muted} />
                    </View>
                  )}
                  <Text style={styles.artistName} numberOfLines={1}>{a.name}</Text>
                  <Text style={styles.artistCount}>{a.count} plays</Text>
                </TouchableOpacity>
              </Link>
            ))}
          </ScrollView>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 100 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  hero: { alignItems: "center", paddingTop: 100, paddingBottom: spacing.xl },
  avatar: { width: 120, height: 120, borderRadius: 60, marginBottom: spacing.md },
  avatarPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 28, fontWeight: "800", color: colors.foreground },
  meta: { fontSize: fontSize.sm, color: colors.muted, marginTop: 4 },
  section: { paddingHorizontal: spacing.lg, marginTop: spacing.xl },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: spacing.sm },
  trackRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  rank: { width: 20, fontSize: fontSize.sm, color: colors.muted, textAlign: "center" },
  trackArt: { width: 36, height: 36, borderRadius: 4 },
  trackArtPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  trackInfo: { flex: 1 },
  trackName: { fontSize: fontSize.md, fontWeight: "500", color: colors.foreground },
  trackArtist: { fontSize: fontSize.sm, color: colors.muted, marginTop: 1 },
  playCount: { fontSize: fontSize.sm, color: colors.muted },
  artistsRow: { paddingTop: spacing.sm, gap: spacing.md },
  artistItem: { width: 80, alignItems: "center" },
  artistAvatar: { width: 64, height: 64, borderRadius: 32 },
  artistName: { fontSize: fontSize.xs, fontWeight: "600", color: colors.foreground, marginTop: 6, textAlign: "center" },
  artistCount: { fontSize: fontSize.xs, color: colors.muted, marginTop: 1 },
});
