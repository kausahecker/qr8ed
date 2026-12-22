import * as SecureStore from "expo-secure-store";

const API_URL = "https://qr8ed.vercel.app";

let sessionToken: string | null = null;

export async function loadToken() {
  sessionToken = await SecureStore.getItemAsync("sessionToken");
}

export async function setToken(token: string) {
  sessionToken = token;
  await SecureStore.setItemAsync("sessionToken", token);
}

export async function clearToken() {
  sessionToken = null;
  await SecureStore.deleteItemAsync("sessionToken");
}

export function getToken() {
  return sessionToken;
}

export async function api<T = unknown>(
  path: string,
  opts?: RequestInit
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts?.headers as Record<string, string>),
  };
  if (sessionToken) {
    headers["Cookie"] = `next-auth.session-token=${sessionToken}`;
  }
  const res = await fetch(`${API_URL}${path}`, { ...opts, headers });
  if (!res.ok) throw new Error(`API ${res.status}: ${path}`);
  return res.json();
}

export { API_URL };
