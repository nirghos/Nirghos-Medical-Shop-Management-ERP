import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuth } from "@/store/auth";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";
/** Server root (for media files): https://host/cafe/api/v1 -> https://host/cafe */
export const API_ROOT = API_URL.replace(/\/api\/v1\/?$/, "");

export function mediaUrl(path: unknown): string | null {
  if (!path || typeof path !== "string") return null;
  if (path.startsWith("http")) return path;
  return `${API_ROOT}${path.startsWith("/") ? "" : "/"}${path}`;
}

export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const { access, branchId } = useAuth.getState();
  if (access) config.headers.Authorization = `Bearer ${access}`;
  if (branchId) config.headers["X-Branch-Id"] = branchId;
  return config;
});

/** Unauthenticated client for the public QR / online menu. */
export const publicApi = axios.create({ baseURL: API_URL });

let refreshing: Promise<string> | null = null;

async function refreshAccess(): Promise<string> {
  const { refresh, setSession, logout } = useAuth.getState();
  if (!refresh) throw new Error("no refresh token");
  try {
    const { data } = await axios.post(`${API_URL}/auth/refresh/`, { refresh });
    setSession({ access: data.access, refresh: data.refresh ?? refresh });
    return data.access as string;
  } catch (e) {
    logout();
    throw e;
  }
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuthCall = original?.url?.includes("/auth/login") || original?.url?.includes("/auth/refresh");
    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        refreshing = refreshing ?? refreshAccess().finally(() => (refreshing = null));
        const token = await refreshing;
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        if (typeof window !== "undefined") window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);
