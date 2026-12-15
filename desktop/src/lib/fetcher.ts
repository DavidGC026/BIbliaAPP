import { request } from "@/lib/api";

export const fetcher = <T>(path: string): Promise<T> => request<T>(path);
