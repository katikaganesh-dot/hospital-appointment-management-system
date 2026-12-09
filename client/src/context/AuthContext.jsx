import { createContext, useCallback, useContext, useEffect, useState } from "react";
import apiClient from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem("medicare_token");
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiClient.get("/auth/me");
      setUser(res.data.data.user);
      setProfile(res.data.data.profile);
    } catch {
      localStorage.removeItem("medicare_token");
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email, password, portalRole = null) => {
    const endpoint =
      portalRole === "admin"
        ? "/auth/admin/login"
        : portalRole === "patient"
        ? "/auth/patient/login"
        : "/auth/login";
    const res = await apiClient.post(endpoint, { email, password });
    const { token, user: loggedUser, profile: loggedProfile } = res.data.data;
    localStorage.setItem("medicare_token", token);
    setUser(loggedUser);
    setProfile(loggedProfile);
    return loggedUser;
  };

  const registerPatient = async (payload) => {
    const res = await apiClient.post("/auth/register", payload);
    return res.data;
  };

  const logout = () => {
    localStorage.removeItem("medicare_token");
    setUser(null);
    setProfile(null);
  };

  const refreshUser = async () => {
    await loadSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAuthenticated: Boolean(user),
        login,
        registerPatient,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
