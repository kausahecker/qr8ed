import { useState } from "react";
import { TouchableOpacity, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../lib/api";
import { colors, spacing, fontSize } from "../lib/theme";

type Props = {
  type: "track" | "artist" | "release";
  slug: string;
  name: string;
  artist?: string;
  image?: string;
};

export default function SaveButton({ type, slug, name, artist, image }: Props) {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    setSaving(true);
    try {
      if (saved) {
        setSaved(false);
      } else {
        await api("/api/library/saved", {
          method: "POST",
          body: JSON.stringify({ type, slug, name, artist, image }),
        });
        setSaved(true);
      }
    } catch {}
    setSaving(false);
  }

  return (
    <TouchableOpacity
      style={[styles.button, saved && styles.buttonSaved]}
      onPress={toggle}
      disabled={saving}
      activeOpacity={0.7}
    >
      <Ionicons
        name={saved ? "heart" : "heart-outline"}
        size={16}
        color={saved ? colors.accent : colors.foreground}
      />
      <Text style={[styles.text, saved && styles.textSaved]}>
        {saved ? "Saved" : "Save"}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row", alignItems: "center", gap: 6,
    marginTop: spacing.lg,
    paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, backgroundColor: colors.surfaceHover,
    borderWidth: 0.5, borderColor: colors.border,
  },
  buttonSaved: { borderColor: colors.accent + "40" },
  text: { fontSize: fontSize.sm, fontWeight: "600", color: colors.foreground },
  textSaved: { color: colors.accent },
});
