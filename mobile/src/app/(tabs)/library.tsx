import { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, Image,
  TouchableOpacity, RefreshControl, TextInput,
} from "react-native";
import { Link, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";

type SavedPlaylist = {
  id: string;
  name: string;
  image?: string;
  tracks: number;
  owner: string;
  source?: string;
};

type SavedItem = {
  id: string;
  type: string;
  entityId: string;
  name: string;
  artist?: string;
  image?: string;
  slug: string;
};

type LibraryTab = "playlists" | "tracks" | "artists" | "releases";

export default function LibraryScreen() {
  const [tab, setTab] = useState<LibraryTab>("playlists");
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [saved, setSaved] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      if (tab === "playlists") {
        const d = await api<{ playlists: SavedPlaylist[] }>("/api/library");
        setPlaylists(d.playlists ?? []);
      } else {
        const d = await api<{ items: SavedItem[] }>(`/api/library/saved?type=${tab === "tracks" ? "track" : tab === "artists" ? "artist" : "release"}`);
        setSaved(d.items ?? []);
      }
    } catch {}
    setLoading(false);
  }, [tab]);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const tabs: { key: LibraryTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: "playlists", label: "Playlists", icon: "list" },
    { key: "tracks", label: "Tracks", icon: "musical-note" },
    { key: "artists", label: "Artists", icon: "mic" },
    { key: "releases", label: "Releases", icon: "disc" },
  ];

  function renderPlaylist({ item }: { item: SavedPlaylist }) {
    return (
      <Link href={`/playlist/${item.id}`} asChild>
        <TouchableOpacity style={styles.row} activeOpacity={0.7}>
          {item.image ? (
            <Image source={{ uri: item.image }} style={styles.art} />
          ) : (
            <View style={[styles.art, styles.artPlaceholder]}>
              <Ionicons name="list" size={20} color={colors.muted} />
            </View>
          )}
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {item.tracks} tracks · {item.owner}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </TouchableOpacity>
      </Link>
    );
  }

  function renderSavedItem({ item }: { item: SavedItem }) {
    const href = tab === "tracks" ? `/track/${item.slug}?track=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.artist ?? "")}`
      : tab === "artists" ? `/artist/${item.slug}`
      : `/release/${item.slug}`;
    return (
      <Link href={href} asChild>
        <TouchableOpacity style={styles.row} activeOpacity={0.7}>
          {item.image ? (
            <Image source={{ uri: item.image }} style={[styles.art, tab === "artists" && styles.roundArt]} />
          ) : (
            <View style={[styles.art, styles.artPlaceholder, tab === "artists" && styles.roundArt]}>
              <Ionicons name={tab === "artists" ? "person" : "musical-note"} size={20} color={colors.muted} />
            </View>
          )}
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            {item.artist && <Text style={styles.sub} numberOfLines={1}>{item.artist}</Text>}
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </TouchableOpacity>
      </Link>
    );
  }

  return (
    <View style={styles.container}>
      {/* Tab pills */}
      <View style={styles.tabBar}>
        {tabs.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabPill, tab === t.key && styles.tabPillActive]}
            onPress={() => setTab(t.key)}
          >
            <Ionicons name={t.icon} size={14} color={tab === t.key ? colors.foreground : colors.muted} />
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "playlists" ? (
        <FlatList
          data={playlists}
          keyExtractor={(item) => item.id}
          renderItem={renderPlaylist}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            !loading ? (
              <View style={styles.empty}>
                <Ionicons name="library" size={48} color={colors.muted} />
                <Text style={styles.emptyText}>Nothing saved yet</Text>
              </View>
            ) : undefined
          }
        />
      ) : (
        <FlatList
          data={saved}
          keyExtractor={(item) => item.id}
          renderItem={renderSavedItem}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            !loading ? (
              <View style={styles.empty}>
                <Ionicons name="library" size={48} color={colors.muted} />
                <Text style={styles.emptyText}>Nothing saved yet</Text>
              </View>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  tabBar: { flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  tabPill: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 20, backgroundColor: colors.surface, borderWidth: 0.5, borderColor: colors.border,
  },
  tabPillActive: { backgroundColor: colors.surfaceHover, borderColor: colors.accent },
  tabLabel: { fontSize: fontSize.sm, color: colors.muted, fontWeight: "500" },
  tabLabelActive: { color: colors.foreground },
  list: { paddingBottom: 100 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  art: { width: 48, height: 48, borderRadius: 6 },
  roundArt: { borderRadius: 24 },
  artPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  info: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: "600", color: colors.foreground },
  sub: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 80 },
  emptyText: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.md },
});
