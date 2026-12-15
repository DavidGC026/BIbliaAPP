import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { PageHeading, RequestFeedback } from "@/components/ui/PageHeading";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { fetcher } from "@/lib/fetcher";
import * as api from "@/lib/api";
import type { FriendRequest, FriendUser } from "@/lib/types";

export function FriendsPage({
  onOpenProfile,
}: {
  onOpenProfile: (username: string) => void;
}) {
  const friends = useSWR<{ friends: FriendUser[] }>("/api/friends", fetcher);
  const requests = useSWR<{ requests: FriendRequest[] }>(
    "/api/friends?tab=pending",
    fetcher,
  );
  const [tab, setTab] = useState("friends");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const results = useSWR<{ users: FriendUser[] }>(
    search ? `/api/users/search?q=${encodeURIComponent(search)}` : null,
    fetcher,
  );
  const action = useAsyncAction();
  const people =
    tab === "search"
      ? (results.data?.users ?? [])
      : (friends.data?.friends ?? []);
  return (
    <div className="desktop-page space-y-6 p-6 lg:p-8">
      <PageHeading
        title="Amigos"
        description="Encuentra a tu comunidad y acompaña su camino de fe."
      />
      <div className="section-tabs" role="group" aria-label="Amistades">
        {[
          ["friends", "Mis amigos"],
          ["requests", `Solicitudes (${requests.data?.requests.length ?? 0})`],
          ["search", "Buscar personas"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <RequestFeedback
        error={action.error || friends.error || requests.error || results.error}
        loading={friends.isLoading || requests.isLoading || results.isLoading}
      />
      {tab === "search" && (
        <form
          className="flex max-w-xl gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(query.trim());
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Nombre o usuario</span>
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nombre o @usuario"
              minLength={2}
              required
            />
          </label>
          <Button type="submit" disabled={query.trim().length < 2}>
            Buscar
          </Button>
        </form>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tab === "requests"
          ? requests.data?.requests.map((person) => (
              <Card key={person.id} className="space-y-4">
                <PersonName person={person} onOpenProfile={onOpenProfile} />
                <div className="flex gap-2">
                  {(["accept", "reject"] as const).map((response) => (
                    <Button
                      key={response}
                      variant={response === "accept" ? "primary" : "outline"}
                      disabled={action.busy}
                      onClick={() =>
                        void action.run(async () => {
                          await api.respondFriendRequest(
                            person.requester_id,
                            response,
                          );
                          await Promise.all([
                            requests.mutate(),
                            friends.mutate(),
                          ]);
                        })
                      }
                    >
                      {response === "accept" ? "Aceptar" : "Rechazar"}
                    </Button>
                  ))}
                </div>
              </Card>
            ))
          : people.map((person) => (
              <Card key={person.id}>
                <PersonName person={person} onOpenProfile={onOpenProfile} />
              </Card>
            ))}
      </div>
      {tab === "requests" && requests.data?.requests.length === 0 && (
        <p className="empty-panel">No tienes solicitudes pendientes.</p>
      )}
      {tab !== "requests" &&
        !friends.isLoading &&
        !results.isLoading &&
        people.length === 0 && (
          <p className="empty-panel">
            {tab === "search"
              ? search
                ? "No encontramos personas con ese nombre."
                : "Escribe al menos dos letras para buscar."
              : "Busca personas por su nombre o @usuario para agregarlas."}
          </p>
        )}
    </div>
  );
}

function PersonName({
  person,
  onOpenProfile,
}: {
  person: { name: string; username: string | null };
  onOpenProfile: (username: string) => void;
}) {
  return (
    <button
      className="flex w-full items-center gap-3 rounded-lg text-left disabled:cursor-default"
      disabled={!person.username}
      onClick={() => person.username && onOpenProfile(person.username)}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
        {person.name.charAt(0)}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold">{person.name}</span>
        <span className="text-sm text-muted-foreground">
          {person.username ? `@${person.username}` : "Sin usuario público"}
        </span>
      </span>
    </button>
  );
}
