import { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, TextInput, FlatList, Image,
  TouchableOpacity, RefreshControl, ScrollView, ActivityIndicator,
} from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";

type SearchResult = {
  id: string;
  name: string;
  subtitle?: string;
  image?: string | null;
  type: "track" | "artist" | "release" | "playlist" | "user";
  slug?: string;
};

type CollectionData = {
  key: string;
  title: string;
  description: string;
  items: SearchResult[];
};

export default function DiscoverScreen() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [collections, setCollections] = useState<CollectionData[]>([]);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ collections: CollectionData[] }>("/api/collections")
      .then((d) => setCollections(d.collections ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const timeout = setTimeout(async () => {
      setSearching(true);
      try {
        const d = await api<{ results: SearchResult[] }>(`/api/spotify/search?q=${encodeURIComponent(query)}&limit=20`);
        setResults(d.results ?? []);
      } catch {}
      setSearching(false);
    }, 400);
    return () => clearTimeout(timeout);
  }, [query]);

  function getHref(item: SearchResult) {
    switch (item.type) {
      case "track": return `/track/${item.slug ?? item.id}?track=${encodeURIComponent(item.name)}&artist=${encodeURIComponent(item.subtitle ?? "")}`;
      case "artist": return `/artist/${item.slug ?? item.id}`;
      case "release": return `/release/${item.slug ?? item.id}`;
      case "playlist": return `/playlist/${item.id}`;
      case "user": return `/user/${item.id}`;
      default: return `/track/${item.id}`;
    }
  }

  function renderResult({ item }: { item: SearchResult }) {
    return (
      <Link href={getHref(item)} asChild>
        <TouchableOpacity style={styles.row} activeOpacity={0.7}>
          {item.image ? (
            <Image source={{ uri: item.image }} style={[styles.art, item.type === "artist" && styles.roundArt]} />
          ) : (
            <View style={[styles.art, styles.artPlaceholder, item.type === "artist" && styles.roundArt]}>
              <Ionicons name={item.type === "artist" ? "person" : "musical-note"} size={20} color={colors.muted} />
            </View>
          )}
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            {item.subtitle && <Text style={styles.sub} numberOfLines={1}>{item.subtitle}</Text>}
          </View>
          <View style={styles.typeBadge}>
            <Text style={styles.typeText}>{item.type}</Text>
          </View>
        </TouchableOpacity>
      </Link>
    );
  }

  function renderCollection(collection: CollectionData) {
    if (!collection.items.length) return null;
    return (
      <View key={collection.key} style={styles.collectionSection}>
        <Text style={styles.collectionTitle}>{collection.title}</Text>
        <Text style={styles.collectionDesc}>{collection.description}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
          {collection.items.slice(0, 10).map((item) => (
            <Link key={item.id} href={getHref(item)} asChild>
              <TouchableOpacity style={styles.carouselItem} activeOpacity={0.7}>
                {item.image ? (
                  <Image source={{ uri: item.image }} style={[styles.carouselArt, item.type === "artist" && styles.carouselRound]} />
                ) : (
                  <View style={[styles.carouselArt, styles.artPlaceholder]}>
                    <Ionicons name="musical-note" size={24} color={colors.muted} />
                  </View>
                )}
                <Text style={styles.carouselName} numberOfLines={1}>{item.name}</Text>
                {item.subtitle && <Text style={styles.carouselSub} numberOfLines={1}>{item.subtitle}</Text>}
              </TouchableOpacity>
            </Link>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search tracks, artists, releases..."
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query ? (
          <TouchableOpacity onPress={() => setQuery("")}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {query.trim() ? (
        searching ? (
          <View style={styles.centered}><ActivityIndicator color={colors.accent} /></View>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => `${item.type}-${item.id}`}
            renderItem={renderResult}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.centered}>
                <Text style={styles.emptyText}>No results found</Text>
              </View>
            }
          />
        )
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {loading ? (
            <View style={styles.centered}><ActivityIndicator color={colors.accent} /></View>
          ) : (
            collections.map(renderCollection)
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: spacing.sm,
    marginHorizontal: spacing.lg, marginVertical: spacing.md,
    paddingHorizontal: spacing.md, paddingVertical: 10,
    backgroundColor: colors.surface, borderRadius: 10,
    borderWidth: 0.5, borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: fontSize.md, color: colors.foreground },
  list: { paddingBottom: 100 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  art: { width: 48, height: 48, borderRadius: 6 },
  roundArt: { borderRadius: 24 },
  artPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  info: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: "600", color: colors.foreground },
  sub: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.surface },
  typeText: { fontSize: fontSize.xs, color: colors.muted, textTransform: "capitalize" },
  centered: { alignItems: "center", justifyContent: "center", paddingTop: 80 },
  emptyText: { fontSize: fontSize.md, color: colors.muted },
  collectionSection: { paddingTop: spacing.xl, paddingBottom: spacing.sm },
  collectionTitle: { fontSize: fontSize.lg, fontWeight: "700", color: colors.foreground, paddingHorizontal: spacing.lg },
  collectionDesc: { fontSize: fontSize.sm, color: colors.muted, paddingHorizontal: spacing.lg, marginTop: 2 },
  carousel: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.md },
  carouselItem: { width: 120 },
  carouselArt: { width: 120, height: 120, borderRadius: 8 },
  carouselRound: { borderRadius: 60 },
  carouselName: { fontSize: fontSize.sm, fontWeight: "600", color: colors.foreground, marginTop: 6 },
  carouselSub: { fontSize: fontSize.xs, color: colors.muted, marginTop: 1 },
});
