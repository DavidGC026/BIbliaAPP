import useSWR from "swr";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeading, RequestFeedback } from "@/components/ui/PageHeading";
import { useAuth } from "@/context/AuthContext";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { fetcher } from "@/lib/fetcher";
import * as api from "@/lib/api";
import type { PublicProfile } from "@/lib/types";

export function PublicProfilePage({
  username,
  onBack,
}: {
  username: string;
  onBack: () => void;
}) {
  const { user } = useAuth();
  const { data, error, isLoading, mutate } = useSWR<{ profile: PublicProfile }>(
    `/api/profile/${encodeURIComponent(username)}`,
    fetcher,
  );
  const action = useAsyncAction();
  const profile = data?.profile;
  return (
    <div className="desktop-page space-y-6 p-6 lg:p-8">
      <Button variant="ghost" onClick={onBack}>
        ← Volver
      </Button>
      <RequestFeedback error={error || action.error} loading={isLoading} />
      {profile && (
        <Card className="max-w-2xl space-y-6 p-8">
          <span className="flex size-20 items-center justify-center rounded-full bg-primary/10 font-serif text-4xl text-primary">
            {profile.name.charAt(0)}
          </span>
          <PageHeading
            title={profile.name}
            description={`@${profile.username ?? username}`}
          />
          <dl className="flex flex-wrap gap-8 border-y border-border py-5">
            {[
              [profile.followersCount, "Seguidores"],
              [profile.followingCount, "Siguiendo"],
              [
                profile.streakCount ?? profile.streak_count ?? 0,
                "Días de racha",
              ],
            ].map(([count, label]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold">{count}</dd>
              </div>
            ))}
          </dl>
          {profile.id !== user?.id && (
            <div className="flex flex-wrap gap-3">
              <Button
                variant={profile.isFollowing ? "outline" : "primary"}
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    await (profile.isFollowing
                      ? api.unfollowUser(username)
                      : api.followUser(username));
                    await mutate();
                  })
                }
              >
                {profile.isFollowing ? "Dejar de seguir" : "Seguir"}
              </Button>
              {profile.friendStatus === "none" && (
                <Button
                  variant="outline"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await api.sendFriendRequest(profile.id);
                      await mutate();
                    })
                  }
                >
                  Agregar a amigos
                </Button>
              )}
              {profile.friendStatus === "pending_received" && (
                <Button
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await api.respondFriendRequest(profile.id, "accept");
                      await mutate();
                    })
                  }
                >
                  Aceptar amistad
                </Button>
              )}
              {profile.friendStatus === "pending_received" && (
                <Button
                  variant="outline"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await api.respondFriendRequest(profile.id, "reject");
                      await mutate();
                    })
                  }
                >
                  Rechazar solicitud
                </Button>
              )}
              {(profile.friendStatus === "friends" ||
                profile.friendStatus === "pending_sent") && (
                <span className="self-center text-sm font-semibold text-primary">
                  {profile.friendStatus === "friends"
                    ? "Son amigos"
                    : "Solicitud enviada"}
                </span>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
