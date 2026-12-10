import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import * as WebBrowser from "expo-web-browser";
import { loadToken, setToken, clearToken, getToken, API_URL } from "./api";

WebBrowser.maybeCompleteAuthSession();

type User = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
};

type AuthState = {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  user: null,
  loading: true,
  signIn: async () => {},
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchSession() {
    try {
      await loadToken();
      const token = getToken();
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      const res = await fetch(`${API_URL}/api/auth/session`, {
        headers: { Cookie: `next-auth.session-token=${token}` },
      });
      const data = await res.json();
      if (data?.user) {
        setUser(data.user);
      } else {
        await clearToken();
        setUser(null);
      }
    } catch {
      setUser(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchSession();
  }, []);

  async function signIn() {
    const result = await WebBrowser.openAuthSessionAsync(
      `${API_URL}/api/auth/signin/google?callbackUrl=${encodeURIComponent(API_URL + "/api/auth/mobile-callback")}`,
      "qr8ed://auth"
    );
    if (result.type === "success" && result.url) {
      const url = new URL(result.url);
      const token = url.searchParams.get("token");
      if (token) {
        await setToken(token);
        await fetchSession();
      }
    }
  }

  async function signOut() {
    await clearToken();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
