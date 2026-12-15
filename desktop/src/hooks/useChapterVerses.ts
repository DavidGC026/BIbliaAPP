import { useCallback, useEffect, useMemo, useState } from "react";
import { repoGetVerses } from "@/lib/repo";
import { useRepairedVerses } from "@/lib/useRepairedVerses";
import type { Verse } from "@/lib/types";

type ChapterRequest = { bibleId: number; bookId: number; chapter: number };
type ChapterResult = {
  request: ChapterRequest;
  verses: Verse[];
  error: string | null;
};
const EMPTY_VERSES: Verse[] = [];

/** No mostrar una respuesta bajo la referencia de otra petición, ni mientras carga. */
export function useChapterVerses(
  bibleId: number,
  bookId: number | null,
  chapter: number,
  enabled = true,
) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(
    () => (enabled && bookId != null ? { bibleId, bookId, chapter } : null),
    [bibleId, bookId, chapter, enabled, attempt],
  );
  const [result, setResult] = useState<ChapterResult | null>(null);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    if (!request) return;
    let active = true;
    repoGetVerses(request.bibleId, request.bookId, request.chapter)
      .then(({ verses }) => {
        if (!active) return;
        if (
          verses.some(
            (verse) =>
              Number(verse.bookId) !== request.bookId ||
              Number(verse.chapter) !== request.chapter,
          )
        )
          throw new Error(
            "El texto recibido no corresponde al capítulo elegido. Intenta cargarlo de nuevo.",
          );
        setResult({ request, verses, error: null });
      })
      .catch((error: unknown) => {
        if (active)
          setResult({
            request,
            verses: EMPTY_VERSES,
            error:
              error instanceof Error
                ? error.message
                : "No se pudo cargar el capítulo.",
          });
      });
    return () => {
      active = false;
    };
  }, [request]);

  const current = request && result?.request === request ? result : null;
  const verses = useRepairedVerses(bibleId, current?.verses ?? EMPTY_VERSES);
  return {
    verses,
    loading: request !== null && current === null,
    error: current?.error ?? null,
    reload,
  };
}
