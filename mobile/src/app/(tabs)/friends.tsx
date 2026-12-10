import { useEffect, useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, Image,
  TouchableOpacity, RefreshControl, TextInput, Alert,
} from "react-native";
import { Link } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../lib/api";
import { colors, spacing, fontSize } from "../../lib/theme";

type Friend = {
  id: string;
  name: string | null;
  image: string | null;
  nowPlaying?: { track: string; artist: string; image?: string } | null;
};

type FriendRequest = {
  id: string;
  fromUser: { id: string; name: string | null; image: string | null };
  toUser: { id: string; name: string | null; image: string | null };
  status: string;
  direction: "sent" | "received";
};

type SearchUser = {
  id: string;
  name: string | null;
  image: string | null;
  friendship: { status: string; direction: "sent" | "received" } | null;
};

export default function FriendsScreen() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUser[]>([]);
  const [searching, setSearching] = useState(false);

  const fetchFriends = useCallback(async () => {
    try {
      const d = await api<{ friends: Friend[]; requests: FriendRequest[] }>("/api/friends");
      setFriends(d.friends ?? []);
      setRequests(d.requests ?? []);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchFriends(); }, [fetchFriends]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timeout = setTimeout(async () => {
      setSearching(true);
      try {
        const d = await api<{ users: SearchUser[] }>(`/api/friends/search?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(d.users ?? []);
      } catch {}
      setSearching(false);
    }, 400);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFriends();
    setRefreshing(false);
  }, [fetchFriends]);

  async function sendRequest(userId: string) {
    try {
      await api("/api/friends/request", { method: "POST", body: JSON.stringify({ toUserId: userId }) });
      fetchFriends();
    } catch {}
  }

  async function respondRequest(requestId: string, accept: boolean) {
    try {
      await api("/api/friends/respond", { method: "POST", body: JSON.stringify({ requestId, accept }) });
      fetchFriends();
    } catch {}
  }

  function renderFriend({ item }: { item: Friend }) {
    return (
      <Link href={`/user/${item.id}`} asChild>
        <TouchableOpacity style={styles.row} activeOpacity={0.7}>
          {item.image ? (
            <Image source={{ uri: item.image }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Ionicons name="person" size={20} color={colors.muted} />
            </View>
          )}
          <View style={styles.info}>
            <Text style={styles.name}>{item.name ?? "User"}</Text>
            {item.nowPlaying && (
              <View style={styles.nowPlaying}>
                <View style={[styles.dot, { backgroundColor: colors.spotify }]} />
                <Text style={styles.nowPlayingText} numberOfLines={1}>
                  {item.nowPlaying.track} — {item.nowPlaying.artist}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Link>
    );
  }

  const pendingReceived = requests.filter((r) => r.status === "pending" && r.direction === "received");

  return (
    <View style={styles.container}>
      {/* Search */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Find people..."
          placeholderTextColor={colors.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery("")}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </TouchableOpacity>
        ) : undefined}
      </View>

      {searchQuery.trim() ? (
        <FlatList
          data={searchResults}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={styles.row}>
              {item.image ? (
                <Image source={{ uri: item.image }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Ionicons name="person" size={20} color={colors.muted} />
                </View>
              )}
              <View style={styles.info}>
                <Text style={styles.name}>{item.name ?? "User"}</Text>
              </View>
              {item.friendship?.status === "accepted" ? (
                <Ionicons name="checkmark-circle" size={24} color={colors.spotify} />
              ) : item.friendship?.status === "pending" ? (
                <Text style={styles.pendingText}>Pending</Text>
              ) : (
                <TouchableOpacity onPress={() => sendRequest(item.id)} style={styles.addBtn}>
                  <Ionicons name="person-add" size={18} color={colors.foreground} />
                </TouchableOpacity>
              )}
            </View>
          )}
          contentContainerStyle={styles.list}
        />
      ) : (
        <FlatList
          data={friends}
          keyExtractor={(item) => item.id}
          renderItem={renderFriend}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <>
              {pendingReceived.length > 0 && (
                <View style={styles.requestsSection}>
                  <Text style={styles.sectionTitle}>Friend Requests</Text>
                  {pendingReceived.map((r) => (
                    <View key={r.id} style={styles.row}>
                      {r.fromUser.image ? (
                        <Image source={{ uri: r.fromUser.image }} style={styles.avatar} />
                      ) : (
                        <View style={[styles.avatar, styles.avatarPlaceholder]}>
                          <Ionicons name="person" size={20} color={colors.muted} />
                        </View>
                      )}
                      <View style={styles.info}>
                        <Text style={styles.name}>{r.fromUser.name ?? "User"}</Text>
                      </View>
                      <TouchableOpacity onPress={() => respondRequest(r.id, true)} style={styles.acceptBtn}>
                        <Ionicons name="checkmark" size={18} color={colors.foreground} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => respondRequest(r.id, false)} style={styles.rejectBtn}>
                        <Ionicons name="close" size={18} color={colors.muted} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
              {friends.length > 0 && <Text style={styles.sectionTitle}>Friends</Text>}
            </>
          }
          ListEmptyComponent={
            !loading ? (
              <View style={styles.empty}>
                <Ionicons name="people" size={48} color={colors.muted} />
                <Text style={styles.emptyText}>No friends yet</Text>
                <Text style={styles.emptySubText}>Search for people to connect with</Text>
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
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarPlaceholder: { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  info: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: "600", color: colors.foreground },
  nowPlaying: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  nowPlayingText: { fontSize: fontSize.xs, color: colors.spotify },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.sm },
  requestsSection: { borderBottomWidth: 0.5, borderBottomColor: colors.border, paddingBottom: spacing.md },
  pendingText: { fontSize: fontSize.sm, color: colors.muted },
  addBtn: { padding: 8, borderRadius: 20, backgroundColor: colors.surfaceHover },
  acceptBtn: { padding: 8, borderRadius: 20, backgroundColor: colors.spotify + "30" },
  rejectBtn: { padding: 8, borderRadius: 20, backgroundColor: colors.surface },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 80 },
  emptyText: { fontSize: fontSize.lg, color: colors.muted, marginTop: spacing.md },
  emptySubText: { fontSize: fontSize.sm, color: colors.muted, marginTop: spacing.xs },
});
