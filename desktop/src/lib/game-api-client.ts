import { request } from "@/lib/api";
import type {
  ContentEnvelope,
  EditorCatalog,
  GameContent,
} from "@/lib/games/catalog";
import type { ProgressOperation, ProgressSyncReply } from "@/lib/games/sync";

export const loadGameContent = () =>
  request<ContentEnvelope>("/api/games/content");
export const synchronizeGameProgress = (
  accountId: number,
  operations: ProgressOperation[],
) =>
  request<ProgressSyncReply>("/api/games/progress", {
    method: "POST",
    body: JSON.stringify({ accountId, operations }),
  });
export const loadEditorCatalog = () =>
  request<EditorCatalog>("/api/admin/games/content");
export const saveEditorCatalog = (catalog: GameContent, revision: number) =>
  request<{ catalog: GameContent; revision: number }>(
    "/api/admin/games/content",
    { method: "PUT", body: JSON.stringify({ catalog, revision }) },
  );
