import { useEffect, useState } from "react";
import { useChapterVerses } from "@/hooks/useChapterVerses";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { BibleVersion } from "@/lib/types";

interface VerseCompareModalProps {
  isOpen: boolean;
  bookId: number;
  bookName: string;
  chapter: number;
  verseNumber: number;
  bibles: BibleVersion[];
  onClose: () => void;
}

export function VerseCompareModal({
  isOpen,
  bookId,
  bookName,
  chapter,
  verseNumber,
  bibles,
  onClose,
}: VerseCompareModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-title"
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border/60 bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon name="compare" size={20} />
            </div>
            <div>
              <h2
                id="compare-title"
                className="text-base sm:text-lg font-bold text-foreground"
              >
                Comparar Versiones
              </h2>
              <p className="text-xs text-muted-foreground font-serif">
                {bookName} {chapter}:{verseNumber}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar comparación"
            className="rounded-xl p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Modal Body: Versions comparison cards grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bibles.map((bible) => (
              <VersionComparisonCard
                key={`${bible.bibleId}/${bookId}/${chapter}/${verseNumber}`}
                bible={bible}
                bookId={bookId}
                bookName={bookName}
                chapter={chapter}
                verseNumber={verseNumber}
              />
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-border/60 bg-muted/20 p-3 sm:px-6 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cerrar
          </Button>
        </div>
      </div>
    </div>
  );
}

function VersionComparisonCard({
  bible,
  bookId,
  bookName,
  chapter,
  verseNumber,
}: {
  bible: BibleVersion;
  bookId: number;
  bookName: string;
  chapter: number;
  verseNumber: number;
}) {
  const { verses, loading, error, reload } = useChapterVerses(
    bible.bibleId,
    bookId,
    chapter,
  );
  const verseText = verses.find(
    (verse) => Number(verse.verse) === verseNumber,
  )?.text;
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    if (!verseText) return;
    try {
      await navigator.clipboard.writeText(
        `«${verseText}»\n— ${bookName} ${chapter}:${verseNumber} (${bible.abbr})`,
      );
      setCopied(true);
      setCopyError(null);
    } catch {
      setCopyError("No se pudo copiar el versículo.");
    }
  }

  return (
    <Card className="p-4 space-y-3 border-border/80 hover:border-primary/40 transition-all flex flex-col justify-between">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
            {bible.abbr}
          </span>
          <span className="text-[11px] text-muted-foreground truncate max-w-[180px]">
            {bible.name}
          </span>
        </div>
        {loading ? (
          <p className="text-xs text-muted-foreground animate-pulse py-2">
            Cargando traducción…
          </p>
        ) : error ? (
          <div
            role="alert"
            className="text-xs text-destructive/80 py-2 space-y-2"
          >
            <p>{error}</p>
            <Button variant="outline" size="sm" onClick={reload}>
              Reintentar
            </Button>
          </div>
        ) : verseText ? (
          <p className="font-serif text-sm leading-relaxed text-foreground">
            {verseText}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground italic py-2">
            Versículo no encontrado en esta versión.
          </p>
        )}
      </div>
      {copyError && (
        <p role="alert" className="text-xs text-destructive">
          {copyError}
        </p>
      )}
      {!loading && verseText && bible.canCopy !== false && (
        <div className="flex justify-end pt-2 border-t border-border/40">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Icon name={copied ? "check" : "copy"} size={13} />
            <span>{copied ? "Copiado" : "Copiar"}</span>
          </Button>
        </div>
      )}
    </Card>
  );
}
