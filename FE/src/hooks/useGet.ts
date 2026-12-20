import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** GET a JSON endpoint (any shape) with TanStack Query. */
export function useGet<T>(path: string, params?: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: ["get", path, params],
    enabled,
    queryFn: async () => (await api.get<T>(path, { params })).data,
  });
}
