import { useRef, useState } from "react";

export function useAsyncAction() {
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<unknown>) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo completar la acción. Inténtalo de nuevo.",
      );
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error };
}
