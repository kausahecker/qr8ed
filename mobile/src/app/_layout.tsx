import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "../lib/auth-context";
import { colors } from "../lib/theme";

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" options={{ animation: "fade" }} />
        <Stack.Screen name="track/[slug]" options={{ headerShown: true, headerTitle: "", headerTransparent: true, headerTintColor: colors.foreground }} />
        <Stack.Screen name="artist/[slug]" options={{ headerShown: true, headerTitle: "", headerTransparent: true, headerTintColor: colors.foreground }} />
        <Stack.Screen name="release/[slug]" options={{ headerShown: true, headerTitle: "", headerTransparent: true, headerTintColor: colors.foreground }} />
        <Stack.Screen name="playlist/[id]" options={{ headerShown: true, headerTitle: "", headerTransparent: true, headerTintColor: colors.foreground }} />
        <Stack.Screen name="user/[id]" options={{ headerShown: true, headerTitle: "", headerTransparent: true, headerTintColor: colors.foreground }} />
        <Stack.Screen name="connections" options={{ headerShown: true, headerTitle: "Connections", headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.foreground }} />
      </Stack>
    </AuthProvider>
  );
}
