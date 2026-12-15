import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RequestFeedback } from "@/components/ui/PageHeading";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { buildGroupJoinUrl } from "@/lib/groupInvite";
import { API_BASE_URL } from "@/lib/config";
import { regenerateGroupInvite } from "@/lib/api";
import type { GroupSummary } from "@/lib/types";

export function GroupInvitation({
  group,
  onChange,
}: {
  group: GroupSummary;
  onChange: (code: string) => void;
}) {
  const action = useAsyncAction();
  const [copied, setCopied] = useState(false);
  const link = group.invite_code
    ? buildGroupJoinUrl(group.invite_code, API_BASE_URL)
    : "";
  return (
    <Card className="space-y-5 p-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold">Invita a tu grupo</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Comparte el enlace o muestra este QR para que puedan unirse desde web
          o móvil.
        </p>
      </div>
      <RequestFeedback error={action.error} />
      {link ? (
        <div className="flex flex-wrap items-center gap-8">
          <QRCodeSVG
            value={link}
            size={200}
            marginSize={4}
            title={`Invitación a ${group.name}`}
            className="rounded-xl"
          />
          <div className="min-w-0 flex-1 space-y-4">
            <p className="font-mono text-2xl tracking-widest">
              {group.invite_code}
            </p>
            <input
              aria-label="Enlace de invitación"
              className="field-input"
              readOnly
              value={link}
              onFocus={(event) => event.target.select()}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    await navigator.clipboard.writeText(link);
                    setCopied(true);
                  })
                }
              >
                {copied ? "Enlace copiado" : "Copiar enlace"}
              </Button>
              <Button
                variant="outline"
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    await navigator.clipboard.writeText(group.invite_code!);
                    setCopied(true);
                  })
                }
              >
                Copiar código
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          El grupo todavía no tiene un código de invitación.
        </p>
      )}
      {group.role === "admin" && (
        <div className="border-t border-border pt-4">
          <Button
            variant="outline"
            disabled={action.busy}
            onClick={() => {
              if (
                !window.confirm(
                  "¿Generar un nuevo código? El enlace anterior dejará de funcionar.",
                )
              )
                return;
              void action.run(async () => {
                const result = await regenerateGroupInvite(group.id);
                onChange(result.invite_code);
                setCopied(false);
              });
            }}
          >
            Generar nuevo código
          </Button>
        </div>
      )}
    </Card>
  );
}
