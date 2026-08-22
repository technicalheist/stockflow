import { QueryClient, useMutation, useQuery, useQueryClient, type UseMutationOptions, type UseQueryOptions } from "@tanstack/react-query";
import { api } from "./api";
import type { ApiError } from "./api";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 30_000
    },
    mutations: {
      retry: false
    }
  }
});

export function useApiQuery<T>(key: readonly unknown[], path: string, options?: Omit<UseQueryOptions<T, ApiError, T, readonly unknown[]>, "queryKey" | "queryFn">) {
  return useQuery<T, ApiError>({
    queryKey: key,
    queryFn: () => api.get<T>(path),
    ...options
  });
}

export function useApiMutation<TData, TVariables = Record<string, unknown>>(
  path: string | ((vars: TVariables) => string),
  method: "post" | "patch" | "delete" = "post",
  options?: UseMutationOptions<TData, ApiError, TVariables>
) {
  return useMutation<TData, ApiError, TVariables>({
    mutationFn: async (vars) => {
      const url = typeof path === "function" ? path(vars) : path;
      const body = method === "delete" ? vars : vars;
      if (method === "post") return api.post<TData>(url, body);
      if (method === "patch") return api.patch<TData>(url, body);
      return api.delete<TData>(url, body);
    },
    ...options
  });
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (keys: string[]) => {
    void qc.invalidateQueries({ queryKey: keys });
  };
}

export function invalidate(keys: string[]) {
  void queryClient.invalidateQueries({ queryKey: keys });
}