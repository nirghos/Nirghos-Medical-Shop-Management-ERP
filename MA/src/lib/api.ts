import AsyncStorage from "@react-native-async-storage/async-storage";
import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuth } from "@/store/auth";

/** Android emulator reaches the host machine at 10.0.2.2; set EXPO_PUBLIC_API_URL for a real device / production. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:8000/api/v1";
export const api = axios.create({ baseURL: API_URL, timeout: 20000 });

api.interceptors.request.use((cfg) => {
  const { access, branchId } = useAuth.getState();
  if (access) cfg.headers.Authorization = `Bearer ${access}`;
  if (branchId) cfg.headers["X-Branch-Id"] = branchId;
  return cfg;
});

let refreshing: Promise<string> | null = null;
async function refreshAccess() {
  const { refresh, setSession, logout } = useAuth.getState();
  if (!refresh) throw new Error("no refresh");
  try {
    const { data } = await axios.post(`${API_URL}/auth/refresh/`, { refresh });
    await setSession({ access: data.access, refresh: data.refresh ?? refresh });
    return data.access as string;
  } catch (e) {
    await logout();
    throw e;
  }
}
api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuth = original?.url?.includes("/auth/login") || original?.url?.includes("/auth/refresh");
    if (error.response?.status === 401 && original && !original._retry && !isAuth) {
      original._retry = true;
      refreshing = refreshing ?? refreshAccess().finally(() => (refreshing = null));
      const token = await refreshing;
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    }
    return Promise.reject(error);
  },
);

export function errorMessage(err: unknown): string {
  const e = err as { response?: { data?: { message?: string; detail?: string; errors?: unknown } }; message?: string; code?: string };
  const d = e?.response?.data;
  if (!e?.response) return "No connection to the server. Check your internet and try again.";
  if (d?.errors) {
    const errs = d.errors as unknown;
    if (Array.isArray(errs)) return String(errs[0]);
    const first = Object.entries(errs as Record<string, unknown>)[0];
    if (first) return `${first[0] === "non_field_errors" ? "" : first[0] + ": "}${Array.isArray(first[1]) ? first[1][0] : String(first[1])}`;
  }
  return d?.message || d?.detail || e?.message || "Something went wrong";
}

/**
 * Read-only offline cache: GET online and remember the answer; when the network is down serve the last synced copy.
 * (Sales are never queued as final — billing always needs the server.)
 */
export async function cachedGet<T>(path: string, params?: Record<string, unknown>): Promise<{ data: T; offline: boolean; syncedAt?: string }> {
  const { branchId } = useAuth.getState();
  const key = `cache:${branchId}:${path}:${JSON.stringify(params ?? {})}`;
  try {
    const { data } = await api.get<T>(path, { params });
    AsyncStorage.setItem(key, JSON.stringify({ data, at: new Date().toISOString() })).catch(() => {});
    return { data, offline: false };
  } catch (e) {
    if (!(e as AxiosError).response) {
      const raw = await AsyncStorage.getItem(key);
      if (raw) {
        const c = JSON.parse(raw);
        return { data: c.data as T, offline: true, syncedAt: c.at };
      }
    }
    throw e;
  }
}
