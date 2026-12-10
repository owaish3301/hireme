import { useCallback, useEffect, useMemo, useState } from "react";
import type { AuthUser } from "@repo/api/auth";
import type { ApiSuccess } from "@repo/api/response";
import { api, refreshAccessToken } from "@/lib/api";
import { removeAccessToken } from "@/utils/accessToken";
import { AuthContext } from "./authContext";

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const res = await api.get<ApiSuccess<{ user: AuthUser }>>("/auth/me");
    setUser(res.data.data.user);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        await refreshAccessToken();
        if (!active) return;
        await fetchMe();
      } catch {
        if (!active) return;
        removeAccessToken();
        setUser(null);
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [fetchMe]);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      removeAccessToken();
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      await fetchMe();
    } catch {
      removeAccessToken();
      setUser(null);
    }
  }, [fetchMe]);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      logout,
      refreshUser,
    }),
    [user, isLoading, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
