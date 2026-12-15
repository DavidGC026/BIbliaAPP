/**
 * Solo 401 invalida la sesión. Un 403 puede ser un permiso o un bloqueo temporal.
 */
export function isAuthError(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  return status === 401;
}

export function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return msg.includes("fetch") || msg.includes("network") || msg.includes("failed");
}
