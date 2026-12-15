import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { PageHeading, RequestFeedback } from "@/components/ui/PageHeading";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import { isSqliteAvailable } from "@/lib/offline/db";
import * as repo from "@/lib/repo";
import * as queue from "@/lib/offlineDownloadManager";
import * as studyStore from "@/lib/offline/studyStore";
import {
  deleteStudyBook,
  listStudyBookCaches,
  type StudyBookCache,
} from "@/lib/offline/chapterStudyStore";
import { STUDY_LABELS, studyBibleId, type ChapterStudyKind } from "@/lib/study";
import type { Book } from "@/lib/types";

type BibleRow = Awaited<
  ReturnType<typeof repo.repoListBiblesWithStatus>
>[number];
const STATUS = {
  queued: "En espera",
  running: "Descargando",
  error: "Descarga interrumpida",
  done: "Completada",
};

export function DownloadsPage() {
  const native = isSqliteAvailable();
  const [bibles, setBibles] = useState<BibleRow[]>([]);
  const [tasks, setTasks] = useState<queue.OfflineDownloadTask[]>(
    queue.getOfflineDownloadSnapshot,
  );
  const [dictionary, setDictionary] =
    useState<studyStore.StudyDownloadInfo | null>(null);
  const [references, setReferences] =
    useState<studyStore.StudyDownloadInfo | null>(null);
  const [caches, setCaches] = useState<StudyBookCache[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [bibleId, setBibleId] = useState(0);
  const [bookId, setBookId] = useState(0);
  const [kind, setKind] = useState<ChapterStudyKind>("interlinear");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>();
  const action = useAsyncAction();
  const refresh = useCallback(async () => {
    const versions = await repo.repoListBiblesWithStatus();
    setError(undefined);
    setBibles(versions);
    setBibleId((current) =>
      versions.some((bible) => bible.bibleId === current)
        ? current
        : (versions.find(b => b.downloaded)?.bibleId ?? versions[0]?.bibleId ?? 0),
    );
    if (native) {
      const [dict, refs, saved] = await Promise.all([
        studyStore.getDictionaryDownloadInfo(),
        studyStore.getCrossRefsDownloadInfo(),
        listStudyBookCaches(),
      ]);
      setDictionary(dict);
      setReferences(refs);
      setCaches(saved);
    }
  }, [native]);
  useEffect(() => {
    let revision = "";
    const unsubscribe = queue.subscribeOfflineDownloads((snapshot) => {
      setTasks(snapshot);
      const next = snapshot
        .map((task) => `${task.id}:${task.status}`)
        .join("|");
      if (next !== revision && snapshot.some((task) => task.status === "done"))
        void refresh().catch(setError);
      revision = next;
    });
    void (async () => {
      if (native) await queue.hydrateOfflineDownloads();
      await refresh();
    })()
      .catch(setError)
      .finally(() => setLoading(false));
    return unsubscribe;
  }, [native, refresh]);
  useEffect(() => {
    if (!bibleId) return;
    let active = true;
    setBooks([]);
    repo
      .repoListBooks(bibleId)
      .then((result) => {
        if (active) {
          setBooks(result.books);
          setBookId(result.books[0]?.bookId ?? 0);
        }
      })
      .catch((cause) => {
        if (active) setError(cause);
      });
    return () => {
      active = false;
    };
  }, [bibleId]);
  const pending = tasks.filter((task) => task.status !== "done");
  const occupied = (id: string) =>
    tasks.some(
      (task) =>
        task.id === id &&
        (task.status === "running" || task.status === "queued"),
    );
  const selectedBook = books.find((book) => book.bookId === bookId);
  async function retry(task: queue.OfflineDownloadTask) {
    if (task.kind === "bible") {
      const bible = bibles.find(
        (item) => item.bibleId === Number(task.targetId),
      );
      if (!bible)
        throw new Error("La versión ya no está disponible en el catálogo.");
      await queue.enqueueBibleDownload(bible);
    } else if (task.kind === "dictionary" || task.kind === "references")
      await queue.enqueueStudyDownload(task.kind);
    else if (task.studyBook)
      await queue.enqueueChapterStudyDownload(task.kind, task.studyBook);
  }
  return (
    <div className="desktop-page space-y-7 p-6 lg:p-8">
      <PageHeading
        title="Tu biblioteca sin conexión"
        description="Guarda la Biblia y tus herramientas de estudio para llevar la lectura contigo."
      />
      <div className="flex gap-3 rounded-xl bg-primary/8 px-5 py-4 text-sm leading-relaxed">
        <Icon
          name="download"
          size={20}
          className="mt-0.5 shrink-0 text-primary"
        />
        <p>
          {native
            ? "Puedes cambiar de sección o minimizar la ventana mientras se descarga. Si cierras la aplicación, la cola continúa al abrirla de nuevo. Si el equipo se suspende o apaga, la descarga espera hasta que vuelva a estar activo."
            : "Abre la aplicación de escritorio instalada para guardar y consultar estos recursos sin conexión."}
        </p>
      </div>
      <RequestFeedback error={error || action.error} loading={loading} />
      {pending.length > 0 && (
        <section aria-label="Cola de descargas" className="space-y-3">
          <h2 className="section-title">Descargas en curso</h2>
          {pending.map((task) => (
            <Card key={task.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{task.label}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {STATUS[task.status]}
                    {task.progress
                      ? ` · ${task.progress.phase} (${task.progress.current}/${task.progress.total})`
                      : ""}
                  </p>
                </div>
                {task.status === "error" && (
                  <Button
                    variant="outline"
                    disabled={action.busy}
                    onClick={() => void action.run(() => retry(task))}
                  >
                    Reintentar
                  </Button>
                )}
              </div>
              {task.progress && (
                <progress
                  className="download-progress"
                  aria-label={`Progreso de ${task.label}`}
                  value={task.progress.current}
                  max={Math.max(1, task.progress.total)}
                />
              )}
              {task.error && (
                <p className="text-sm text-destructive">{task.error}</p>
              )}
            </Card>
          ))}
        </section>
      )}
      <section className="space-y-4">
        <h2 className="section-title">Versiones de la Biblia</h2>
        {!loading && !bibles.length && (
          <div className="space-y-3">
            {error == null && <p>No hay versiones disponibles.</p>}
            <Button variant="outline" onClick={() => void action.run(refresh)}>Reintentar</Button>
          </div>
        )}
        <div className="divide-y divide-border rounded-2xl border border-border bg-card">
          {bibles.map((bible) => (
            <div
              key={bible.bibleId}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div className="flex min-w-0 items-center gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/5 text-xs font-bold text-primary">
                  {bible.abbr}
                </span>
                <div>
                  <h3 className="font-semibold">{bible.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {bible.downloaded
                      ? `${bible.verseCount.toLocaleString("es")} versículos · Disponible sin conexión`
                      : bible.canDownload
                        ? "Lista para descargar"
                        : "Disponible solo en línea"}
                  </p>
                </div>
              </div>
              {bible.downloaded ? (
                <Button
                  variant="ghost"
                  disabled={action.busy || occupied(`bible:${bible.bibleId}`)}
                  onClick={() => {
                    if (
                      window.confirm(
                        `¿Eliminar la copia descargada de ${bible.abbr}?`,
                      )
                    )
                      void action.run(async () => {
                        await repo.deleteDownloadedBible(bible.bibleId);
                        await refresh();
                      });
                  }}
                >
                  Eliminar copia
                </Button>
              ) : (
                bible.canDownload && (
                  <Button
                    variant="outline"
                    disabled={
                      !native ||
                      action.busy ||
                      occupied(`bible:${bible.bibleId}`)
                    }
                    onClick={() =>
                      void action.run(() => queue.enqueueBibleDownload(bible))
                    }
                  >
                    {occupied(`bible:${bible.bibleId}`)
                      ? "En cola"
                      : "Descargar"}
                  </Button>
                )
              )}
            </div>
          ))}
        </div>
      </section>
      <section className="space-y-4">
        <h2 className="section-title">Herramientas de estudio</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              [
                "dictionary",
                "Diccionario Strong",
                dictionary,
                "Palabras originales, transliteraciones y definiciones.",
              ],
              [
                "references",
                "Referencias cruzadas",
                references,
                "Conexiones entre pasajes y mapa de referencias.",
              ],
            ] as const
          ).map(([resource, label, info, description]) => (
            <Card key={resource} className="space-y-4">
              <div>
                <h3 className="font-serif text-xl font-semibold">{label}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {description}
                </p>
              </div>
              <p className="text-xs font-medium text-primary">
                {info
                  ? `${info.total.toLocaleString("es")} registros guardados`
                  : "Sin descargar"}
              </p>
              <Button
                variant="outline"
                disabled={
                  !native || action.busy || occupied(`${resource}:default`)
                }
                onClick={() =>
                  void action.run(async () => {
                    if (info) {
                      if (!window.confirm(`¿Eliminar la copia de ${label}?`))
                        return;
                      await (resource === "dictionary"
                        ? studyStore.deleteDictionary()
                        : studyStore.deleteCrossReferences());
                      await refresh();
                    } else await queue.enqueueStudyDownload(resource);
                  })
                }
              >
                {occupied(`${resource}:default`)
                  ? "En cola"
                  : info
                    ? "Eliminar copia"
                    : "Descargar"}
              </Button>
            </Card>
          ))}
        </div>
      </section>
      <section className="space-y-4">
        <h2 className="section-title">Estudio por libro</h2>
        <Card className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Descarga el interlineal hebreo y griego o los comentarios
            disponibles. Los capítulos que consultas también se guardan
            automáticamente.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-2 text-sm font-medium">
              Recurso
              <select
                className="field-input"
                value={kind}
                onChange={(event) =>
                  setKind(event.target.value as ChapterStudyKind)
                }
              >
                <option value="interlinear">Interlineal</option>
                <option value="commentaries">Comentarios</option>
              </select>
            </label>
            <label className="space-y-2 text-sm font-medium">
              Versión
              <select
                className="field-input"
                value={bibleId}
                onChange={(event) => setBibleId(Number(event.target.value))}
              >
                {bibles.map((bible) => (
                  <option key={bible.bibleId} value={bible.bibleId}>
                    {bible.abbr}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm font-medium">
              Libro
              <select
                className="field-input"
                value={bookId}
                onChange={(event) => setBookId(Number(event.target.value))}
              >
                {books.map((book) => (
                  <option key={book.bookId} value={book.bookId}>
                    {book.bookName}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Button
            disabled={
              !native ||
              !selectedBook ||
              action.busy ||
              occupied(`${kind}:${studyBibleId(kind, bibleId)}:${bookId}`)
            }
            onClick={() =>
              selectedBook &&
              void action.run(() =>
                queue.enqueueChapterStudyDownload(kind, {
                  ...selectedBook,
                  bibleId,
                }),
              )
            }
          >
            Descargar libro
          </Button>
        </Card>
        {caches.length > 0 && (
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            {caches.map((cache) => (
              <div
                key={`${cache.kind}:${cache.bibleId}:${cache.bookId}`}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {STUDY_LABELS[cache.kind]} ·{" "}
                    {books.find((book) => book.bookId === cache.bookId)
                      ?.bookName ?? `Libro ${cache.bookId}`}
                    {cache.kind === "commentaries"
                      ? ` · ${bibles.find((bible) => bible.bibleId === cache.bibleId)?.abbr ?? cache.bibleId}`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {cache.chapters} capítulos guardados ·{" "}
                    {cache.items.toLocaleString("es")} elementos
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={
                      action.busy ||
                      occupied(`${cache.kind}:${cache.bibleId}:${cache.bookId}`)
                    }
                    onClick={() => {
                      const book = books.find(
                        (item) => item.bookId === cache.bookId,
                      );
                      if (book)
                        void action.run(() =>
                          queue.enqueueChapterStudyDownload(cache.kind, {
                            ...book,
                            bibleId: cache.bibleId || bibleId,
                            refresh: true,
                          }),
                        );
                    }}
                  >
                    Actualizar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={
                      action.busy ||
                      occupied(`${cache.kind}:${cache.bibleId}:${cache.bookId}`)
                    }
                    onClick={() => {
                      if (
                        window.confirm("¿Eliminar estos capítulos descargados?")
                      )
                        void action.run(async () => {
                          await queue.forgetStudyBookTask(
                            cache.kind,
                            cache.bibleId,
                            cache.bookId,
                          );
                          await deleteStudyBook(
                            cache.kind,
                            cache.bibleId,
                            cache.bookId,
                          );
                          await refresh();
                        });
                    }}
                  >
                    Eliminar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
