import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Image, ScrollView, ActivityIndicator, FlatList, TouchableOpacity } from "react-native";
import { useLocalSearchParams, Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";
import SaveButton from "../../components/save-button";

type ArtistData = {
  name: string;
  image?: string;
  genres?: string[];
  followers?: number;
  monthlyListeners?: number;
  bio?: string;
};

type TopTrack = {
  id: string;
  name: string;
  artist: string;
  release: string;
  image?: string;
  slug?: string;
};

export default function ArtistScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [data, setData] = useState<ArtistData | null>(null);
  const [topTracks, setTopTracks] = useState<TopTrack[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const d = await api<ArtistData>(`/api/music/artist/${slug}`);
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
          <Image source={{ uri: data.image }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarPlaceholder]}>
            <Ionicons name="person" size={48} color={colors.muted} />
          </View>
        )}
        <Text style={styles.name}>{data?.name ?? slug}</Text>
        {data?.genres && data.genres.length > 0 && (
          <Text style={styles.genres}>{data.genres.slice(0, 3).join(" · ")}</Text>
        )}
        {data?.followers != null && (
          <Text style={styles.followers}>{data.followers.toLocaleString()} followers</Text>
        )}
        <SaveButton type="artist" slug={slug!} name={data?.name ?? slug!} image={data?.image} />
      </View>

      {data?.bio && (
        <View style={styles.bioSection}>
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.bioText}>{data.bio}</Text>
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
  avatar: { width: 160, height: 160, borderRadius: 80, marginBottom: spacing.lg },
  avatarPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 28, fontWeight: "800", color: colors.foreground, textAlign: "center" },
  genres: { fontSize: fontSize.md, color: colors.mutedForeground, marginTop: 4 },
  followers: { fontSize: fontSize.sm, color: colors.muted, marginTop: 4 },
  bioSection: { paddingHorizontal: spacing.lg, marginTop: spacing.xl },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: spacing.sm },
  bioText: { fontSize: fontSize.md, color: colors.mutedForeground, lineHeight: 22 },
});
