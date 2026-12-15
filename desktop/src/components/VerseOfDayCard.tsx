import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { getVerseOfDay } from "@/lib/api";
import * as repo from "@/lib/repo";
import { cacheVerseOfDay, getCachedVerseOfDay } from "@/lib/offline/appCache";
import { VerseImageCreatorModal } from "@/components/VerseImageCreatorModal";
import { DEFAULT_BIBLE_ID } from "@/lib/config";
import { resolveVerseBackgroundImage } from "@/lib/resolveVerseBackground";
import type { BibleTarget, BibleVersion, VerseOfDay } from "@/lib/types";

const THEME_COLORS: Record<string, string> = {
  Amor: "bg-rose-500/20 text-rose-100 border-rose-400/30",
  Fe: "bg-amber-500/20 text-amber-100 border-amber-400/30",
  Fortaleza: "bg-emerald-500/20 text-emerald-100 border-emerald-400/30",
  Ansiedad: "bg-indigo-500/20 text-indigo-100 border-indigo-400/30",
  Esperanza: "bg-sky-500/20 text-sky-100 border-sky-400/30",
  Paz: "bg-teal-500/20 text-teal-100 border-teal-400/30",
  Consuelo: "bg-purple-500/20 text-purple-100 border-purple-400/30",
  Promesa: "bg-fuchsia-500/20 text-fuchsia-100 border-fuchsia-400/30",
};

type Props = {
  onReadInBible?: (target: BibleTarget) => void;
  imageRequest?: number;
};

export function VerseOfDayCard({ onReadInBible, imageRequest = 0 }: Props) {
  const [verse, setVerse] = useState<VerseOfDay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [bibles, setBibles] = useState<BibleVersion[]>([]);
  const [bibleId, setBibleId] = useState(DEFAULT_BIBLE_ID);
  const [imageOpen, setImageOpen] = useState(false);
  useEffect(() => {
    if (imageRequest > 0) setImageOpen(true);
  }, [imageRequest]);

  useEffect(() => {
    repo
      .repoListBibles()
      .then(({ bibles: list, defaultBibleId }) => {
        setBibles(list);
        if (!list.some((item) => item.bibleId === bibleId))
          setBibleId(defaultBibleId ?? list[0]?.bibleId ?? 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getVerseOfDay(bibleId || undefined)
      .then(async (v) => {
        if (cancelled) return;
        if (!v.backgroundImage && v.theme) {
          v = {
            ...v,
            backgroundImage:
              (await resolveVerseBackgroundImage(v)) ?? undefined,
          };
        }
        cacheVerseOfDay(bibleId || v.idBible, v);
        setVerse(v);
      })
      .catch((err) => {
        if (!cancelled) {
          const cached = getCachedVerseOfDay(bibleId);
          if (cached) {
            setVerse({
              ...cached,
              backgroundImage: cached.backgroundImage?.startsWith("data:")
                ? cached.backgroundImage
                : undefined,
            });
            setError(null);
          } else {
            setError(err instanceof Error ? err.message : "No se pudo cargar");
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bibleId]);

  const hasBg = Boolean(verse?.backgroundImage);
  const themeClass =
    verse?.theme &&
    (THEME_COLORS[verse.theme] ??
      "bg-primary/20 text-primary-foreground border-primary/30");
  const currentBible = bibles.find((item) => item.bibleId === verse?.idBible);

  async function share() {
    if (!verse || currentBible?.canShare === false) return;
    const text = `“${verse.text}”\n\n— ${verse.reference}${currentBible?.abbr ? ` (${currentBible.abbr})` : ""}\n\nCompartido desde BibliaAPP`;
    if (navigator.share)
      await navigator.share({ title: verse.reference, text }).catch(() => {});
    else await navigator.clipboard.writeText(text);
  }

  if (loading) {
    return (
      <div className="overflow-hidden rounded-2xl border bg-card p-8 text-center shadow-sm">
        <p className="text-muted-foreground">Cargando versículo del día…</p>
      </div>
    );
  }

  if (error || !verse) {
    return (
      <div className="overflow-hidden rounded-2xl border bg-card p-8 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">
          Versículo del día
        </p>
        <p className="mt-3 text-sm text-destructive">
          {error ?? "No disponible"}
        </p>
      </div>
    );
  }

  const content = (
    <>
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <p
          className={`text-left text-[10px] font-semibold uppercase tracking-[0.16em] ${hasBg ? "text-white/80" : "text-primary"}`}
        >
          Versículo del día
        </p>
        {verse.theme ? (
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${
              hasBg
                ? themeClass
                : "bg-primary/10 text-primary border-primary/20"
            }`}
          >
            {verse.theme.toUpperCase()}
          </span>
        ) : null}
        {bibles.length > 1 ? (
          <select
            aria-label="Versión del versículo diario"
            value={bibleId}
            onChange={(e) => setBibleId(Number(e.target.value))}
            className={`rounded-lg border px-3 py-1.5 text-xs ${hasBg ? "border-white/30 bg-black/25 text-white" : "border-border bg-card text-foreground"}`}
          >
            {bibles.map((item) => (
              <option
                key={item.bibleId}
                value={item.bibleId}
                className="bg-card text-foreground"
              >
                {item.abbr}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      <blockquote
        className={`mt-7 max-w-2xl font-serif text-2xl font-normal leading-relaxed md:text-[1.625rem] ${
          hasBg ? "text-white" : "text-foreground"
        }`}
      >
        “{verse.text}”
      </blockquote>
      <p
        className={`mt-5 text-sm font-semibold md:text-base ${
          hasBg ? "text-white/85" : "text-muted-foreground"
        }`}
      >
        — {verse.reference}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {onReadInBible ? (
          <Button
            size="sm"
            variant="outline"
            className={
              hasBg
                ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                : ""
            }
            onClick={() =>
              onReadInBible({
                bookId: verse.idBook,
                chapter: verse.chapter,
                bibleId: verse.idBible,
              })
            }
          >
            Leer en la Biblia
          </Button>
        ) : null}
        {currentBible?.canCreateImages !== false ? (
          <Button
            size="sm"
            variant="outline"
            className={
              hasBg
                ? "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                : ""
            }
            onClick={() => setImageOpen(true)}
          >
            Crear imagen
          </Button>
        ) : null}
        {currentBible?.canShare !== false ? (
          <Button size="sm" onClick={share}>
            Compartir
          </Button>
        ) : null}
      </div>
      <VerseImageCreatorModal
        open={imageOpen}
        onClose={() => setImageOpen(false)}
        text={verse.text}
        reference={verse.reference}
        abbr={currentBible?.abbr ?? ""}
      />
    </>
  );

  if (hasBg) {
    return (
      <div className="relative w-full overflow-hidden rounded-2xl border border-border/80 shadow-sm transition-all hover:shadow-md">
        <div className="relative min-h-[380px] lg:min-h-[400px] w-full flex flex-col justify-center">
          <img
            src={verse.backgroundImage!}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[1px]" />
          <div className="relative z-10 flex h-full flex-col items-center justify-center p-6 text-center md:p-8">
            {content}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-border/80 bg-card/60 shadow-sm backdrop-blur-xl transition-all hover:shadow-md min-h-[380px] lg:min-h-[400px] flex flex-col justify-center">
      <div className="relative z-10 flex flex-col items-center p-6 text-center md:p-8">
        {content}
      </div>
    </div>
  );
}
