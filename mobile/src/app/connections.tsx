import { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../lib/api";
import { colors, spacing, fontSize } from "../lib/theme";

type Device = {
  id: string;
  mac: string;
  name: string;
  deviceType: string;
  icon: string;
  isAllowed: boolean;
  lastSeen: string;
  scrobbleCount: number;
};

type ClientInfo = {
  clientId: string;
  device: string | null;
  app: string | null;
  lastSeen: string;
};

function getDeviceIcon(type: string): keyof typeof Ionicons.glyphMap {
  switch (type) {
    case "earbuds":
    case "headphones": return "headset";
    case "speaker": return "volume-high";
    case "car": return "car";
    case "computer": return "desktop";
    default: return "radio";
  }
}

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function ConnectionsScreen() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [clients, setClients] = useState<ClientInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const d = await api<{ devices: Device[]; clients: ClientInfo[] }>("/api/connections");
      setDevices(d.devices ?? []);
      setClients(d.clients ?? []);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  async function toggleDevice(device: Device) {
    try {
      await api(`/api/devices/${device.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isAllowed: !device.isAllowed }),
      });
      fetchData();
    } catch {}
  }

  return (
    <FlatList
      style={styles.container}
      data={devices}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      ListHeaderComponent={
        <>
          {/* Connected clients */}
          {clients.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Active Clients</Text>
              {clients.map((c) => (
                <View key={c.clientId} style={styles.row}>
                  <Ionicons name="globe" size={20} color={colors.mutedForeground} />
                  <View style={styles.info}>
                    <Text style={styles.name}>{c.app ?? c.clientId}</Text>
                    <Text style={styles.meta}>{c.device ?? "Unknown device"} · {timeAgo(c.lastSeen)}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Devices</Text>
          </View>
        </>
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Ionicons name={getDeviceIcon(item.deviceType)} size={22} color={item.isAllowed ? colors.foreground : colors.muted} />
          <View style={styles.info}>
            <Text style={[styles.name, !item.isAllowed && styles.nameDisabled]}>{item.name}</Text>
            <Text style={styles.meta}>
              {item.scrobbleCount} scrobbles · Last seen {timeAgo(item.lastSeen)}
            </Text>
          </View>
          <TouchableOpacity onPress={() => toggleDevice(item)} style={[styles.toggleBtn, item.isAllowed && styles.toggleBtnActive]}>
            <Ionicons name={item.isAllowed ? "checkmark" : "close"} size={16} color={item.isAllowed ? colors.foreground : colors.muted} />
          </TouchableOpacity>
        </View>
      )}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        !loading ? (
          <View style={styles.empty}>
            <Ionicons name="wifi" size={48} color={colors.muted} />
            <Text style={styles.emptyText}>No devices connected</Text>
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { paddingBottom: 100 },
  section: { borderBottomWidth: 0.5, borderBottomColor: colors.border, paddingBottom: spacing.md },
  sectionHeader: { paddingTop: spacing.lg },
  sectionTitle: { fontSize: fontSize.sm, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  info: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: "600", color: colors.foreground },
  nameDisabled: { color: colors.muted },
  meta: { fontSize: fontSize.sm, color: colors.muted, marginTop: 2 },
  toggleBtn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 0.5, borderColor: colors.border },
  toggleBtnActive: { backgroundColor: colors.spotify + "20", borderColor: colors.spotify + "40" },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 80 },
  emptyText: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.md },
});
