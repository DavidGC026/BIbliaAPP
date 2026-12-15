import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { PageHeading, RequestFeedback } from "@/components/ui/PageHeading";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import * as api from "@/lib/api";
import type { DiscipleProgress, DiscipleshipRelation } from "@/lib/types";

const STATUS: Record<string, string> = {
  pending: "Solicitud pendiente",
  active: "Acompañamiento activo",
  declined: "Solicitud rechazada",
  ended: "Finalizado",
};

export function DiscipleshipPage({
  onOpenProfile,
}: {
  onOpenProfile: (username: string) => void;
}) {
  const { data, error, isLoading, mutate } = useSWR(
    "discipleship",
    api.listDiscipleship,
  );
  const [username, setUsername] = useState("");
  const [progress, setProgress] = useState<Record<number, DiscipleProgress>>(
    {},
  );
  const [sent, setSent] = useState(false);
  const action = useAsyncAction();
  function person(relation: DiscipleshipRelation) {
    return (
      <div>
        <h3 className="font-semibold">{relation.partner_name}</h3>
        {relation.partner_username && (
          <button
            className="mt-1 text-sm text-primary hover:underline"
            onClick={() => onOpenProfile(relation.partner_username!)}
          >
            @{relation.partner_username}
          </button>
        )}
      </div>
    );
  }
  const pending =
    data?.asMentor.filter((relation) => relation.status === "pending") ?? [];
  const disciples =
    data?.asMentor.filter((relation) => relation.status === "active") ?? [];
  return (
    <div className="desktop-page space-y-7 p-6 lg:p-8">
      <PageHeading
        title="Discipulado"
        description="Camina acompañado. Conecta con tu mentor o sigue el crecimiento de quienes guías."
      />
      <RequestFeedback error={error || action.error} loading={isLoading} />
      <Card className="max-w-2xl space-y-3">
        <h2 className="font-serif text-xl font-semibold">
          Solicitar acompañamiento
        </h2>
        <p className="text-sm text-muted-foreground">
          Tu mentor recibirá una solicitud para comenzar.
        </p>
        <form
          className="flex flex-wrap gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void action.run(async () => {
              await api.requestDiscipleship(username.trim().replace(/^@/, ""));
              setUsername("");
              setSent(true);
              await mutate();
            });
          }}
        >
          <Input
            aria-label="Usuario del mentor"
            className="min-w-48 flex-1"
            placeholder="@usuario del mentor"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setSent(false);
            }}
            required
          />
          <Button
            type="submit"
            loading={action.busy}
            disabled={!username.trim().replace(/^@/, "")}
          >
            Enviar solicitud
          </Button>
        </form>
        {sent && (
          <p role="status" className="text-sm text-primary">
            Solicitud enviada.
          </p>
        )}
      </Card>
      {pending.length > 0 && (
        <section className="space-y-3">
          <h2 className="section-title">Solicitudes para ti</h2>
          {pending.map((relation) => (
            <Card
              key={relation.id}
              className="flex flex-wrap items-center justify-between gap-4"
            >
              {person(relation)}
              <div className="flex gap-2">
                {[true, false].map((accept) => (
                  <Button
                    key={String(accept)}
                    variant={accept ? "primary" : "outline"}
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        await api.respondDiscipleship(relation.id, accept);
                        await mutate();
                      })
                    }
                  >
                    {accept ? "Aceptar" : "Rechazar"}
                  </Button>
                ))}
              </div>
            </Card>
          ))}
        </section>
      )}
      {!isLoading && data && (
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="section-title">Tus discípulos</h2>
            {!disciples.length && (
              <p className="empty-panel">
                Cuando aceptes una solicitud, verás aquí su progreso.
              </p>
            )}
            {disciples.map((relation) => {
              const detail = progress[relation.partner_id];
              return (
                <Card key={relation.id} className="space-y-4">
                  {person(relation)}
                  <Button
                    variant="outline"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        const result = await api.getDiscipleProgress(
                          relation.partner_id,
                        );
                        setProgress((current) => ({
                          ...current,
                          [relation.partner_id]: result.progress,
                        }));
                      })
                    }
                  >
                    Ver progreso
                  </Button>
                  {detail && (
                    <div className="space-y-3 border-t border-border pt-4">
                      <p className="text-sm font-semibold text-primary">
                        {detail.streak_count} días de racha
                      </p>
                      <h4 className="text-sm font-medium">Planes de lectura</h4>
                      {detail.reading_plans.length ? (
                        detail.reading_plans.map((plan) => (
                          <p
                            key={plan.plan_id}
                            className="text-sm text-muted-foreground"
                          >
                            {plan.name}
                          </p>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Aún no hay planes activos.
                        </p>
                      )}
                      <h4 className="text-sm font-medium">
                        Devocionales recientes
                      </h4>
                      {detail.devotionals.map((note) => (
                        <p
                          key={note.id}
                          className="text-sm text-muted-foreground"
                        >
                          {note.title}
                          {note.verse_ref ? ` · ${note.verse_ref}` : ""}
                        </p>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </section>
          <section className="space-y-3">
            <h2 className="section-title">Tu mentor</h2>
            {!data.asDisciple.length && (
              <p className="empty-panel">
                Solicita acompañamiento con el usuario de quien te guía.
              </p>
            )}
            {data.asDisciple.map((relation) => (
              <Card key={relation.id} className="space-y-3">
                {person(relation)}
                <p className="text-sm text-muted-foreground">
                  {STATUS[relation.status] ?? relation.status}
                </p>
              </Card>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
