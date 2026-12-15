import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { htmlToPlain } from "@/lib/notebookCovers";
import { clearRecovery, readRecovery, recoveryChanged, type Recovery } from "@/lib/noteRecovery";

export function RecoverNotes({ restore, busy }: { restore: (draft: Recovery) => void; busy: boolean }) {
  const userId = useAuth().user!.id;
  const [copies, setCopies] = useState(() => readRecovery(userId));
  useEffect(() => {
    const refresh = () => setCopies(readRecovery(userId));
    window.addEventListener(recoveryChanged, refresh);
    return () => window.removeEventListener(recoveryChanged, refresh);
  }, [userId]);

  if (!copies.length) return null;
  return (
    <section className="rounded-xl border border-border bg-card px-4 py-3" aria-label="Borradores">
      <h2 className="font-semibold">Ediciones sin confirmar en este equipo</h2>
      <p className="mt-1 text-xs text-muted-foreground">Puedes recuperarlas en otra nota y conservar la original.</p>
      {copies.map(copy => (
        <div key={copy.key} className="mt-3 flex flex-wrap items-center gap-2">
          <div className="min-w-44 flex-1">
            <p className="truncate text-sm">{copy.title || "Sin título"} · {new Date(copy.modified).toLocaleString("es-MX")}</p>
            <p className="truncate text-xs text-muted-foreground">{htmlToPlain(copy.html).slice(0, 180)}</p>
          </div>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => restore(copy)}>Recuperar copia</Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => {
            if (confirm("¿Descartar este borrador del equipo? La nota original se conservará.")) clearRecovery(copy.key);
          }}>Descartar</Button>
        </div>
      ))}
    </section>
  );
}
