import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { PageHeading, RequestFeedback } from "@/components/ui/PageHeading";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { fetcher } from "@/lib/fetcher";
import * as api from "@/lib/api";
import type { GroupSummary, UserPrayer } from "@/lib/types";

export function PrayersPage() {
  const { data, error, isLoading, mutate } = useSWR<{ prayers: UserPrayer[] }>(
    "/api/prayers",
    fetcher,
  );
  const { data: groups } = useSWR<{ groups: GroupSummary[] }>(
    "/api/groups",
    fetcher,
  );
  const action = useAsyncAction();
  const [filter, setFilter] = useState("active");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [groupId, setGroupId] = useState("");
  const prayers = data?.prayers ?? [];
  return (
    <div className="desktop-page space-y-6 p-6 lg:p-8">
      <PageHeading
        title="Oración"
        description="Un lugar para tus peticiones, agradecimientos y respuestas."
      >
        <Button onClick={() => setCreating(!creating)}>
          {creating ? "Cerrar formulario" : "Nueva petición"}
        </Button>
      </PageHeading>
      <RequestFeedback error={error || action.error} loading={isLoading} />
      {creating && (
        <Card>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void action.run(async () => {
                await api.createPrayer({
                  title: title.trim(),
                  description: description.trim(),
                  visibility: groupId ? "group" : "private",
                  groupId: groupId ? Number(groupId) : null,
                });
                setTitle("");
                setDescription("");
                setCreating(false);
                await mutate();
              });
            }}
          >
            <label className="block space-y-2 text-sm font-semibold">
              Petición
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                maxLength={200}
              />
            </label>
            <label className="block space-y-2 text-sm font-semibold">
              Descripción
              <textarea
                className="field-input min-h-28"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>
            <label className="block space-y-2 text-sm font-semibold">
              Quién puede verla
              <select
                className="field-input"
                value={groupId}
                onChange={(event) => setGroupId(event.target.value)}
              >
                <option value="">Solo yo</option>
                {groups?.groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="submit"
              loading={action.busy}
              disabled={!title.trim()}
            >
              Guardar petición
            </Button>
          </form>
        </Card>
      )}
      <div
        className="section-tabs"
        role="group"
        aria-label="Estado de las peticiones"
      >
        {[
          ["active", "Activas"],
          ["answered", "Respondidas"],
          ["archived", "Archivadas"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {label}{" "}
            <span className="tabular-nums">
              {prayers.filter((prayer) => prayer.status === key).length}
            </span>
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {prayers
          .filter((prayer) => prayer.status === filter)
          .map((prayer) => (
            <Card key={prayer.id} className="flex flex-col gap-3">
              <span className="text-xs font-medium text-muted-foreground">
                {prayer.visibility === "group"
                  ? "Compartida con tu grupo"
                  : "Personal"}{" "}
                · {new Date(prayer.created_at).toLocaleDateString("es")}
              </span>
              <h2 className="font-serif text-xl font-semibold">
                {prayer.title}
              </h2>
              <p className="flex-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {prayer.description}
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                {filter !== "answered" && (
                  <Button
                    size="sm"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        await api.updatePrayerStatus(prayer.id, "answered");
                        await mutate();
                      })
                    }
                  >
                    Marcar respondida
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await api.updatePrayerStatus(
                        prayer.id,
                        filter === "archived" ? "active" : "archived",
                      );
                      await mutate();
                    })
                  }
                >
                  {filter === "archived" ? "Reactivar" : "Archivar"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={action.busy}
                  onClick={() => {
                    if (window.confirm("¿Eliminar esta petición de oración?"))
                      void action.run(async () => {
                        await api.deletePrayer(prayer.id);
                        await mutate();
                      });
                  }}
                >
                  Eliminar
                </Button>
              </div>
            </Card>
          ))}
      </div>
      {!isLoading &&
        !error &&
        !prayers.some((prayer) => prayer.status === filter) && (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
            No hay peticiones en esta sección. Puedes crear una con «Nueva
            petición».
          </p>
        )}
    </div>
  );
}
