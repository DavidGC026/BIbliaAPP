import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useBibleSearch } from "@/lib/useBibleSearch";

type Props = {
  onOpenVerse: (bookId: number, chapter: number, bibleId: number, verse: number) => void;
};

export function BibleSearch({ onOpenVerse }: Props) {
  const {
    bibles, bibleId, query, results, isReference, hasMore, searched, loading, error,
    search, changeBible, changeQuery,
  } = useBibleSearch();

  return (
    <div className="desktop-page space-y-4 p-6">
      <header>
        <h1 className="text-2xl font-bold text-foreground">
          Buscar en la Biblia
        </h1>
        <p className="text-sm text-muted-foreground">
          Texto o referencia (ej. Juan 3:16). Offline: requiere versión
          descargada.
        </p>
      </header>

      <Card className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <select
            value={bibleId}
            onChange={(e) => changeBible(Number(e.target.value))}
            className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            {bibles.map((b) => (
              <option key={b.bibleId} value={b.bibleId}>
                {b.abbr}
              </option>
            ))}
          </select>
          <input
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search()}
            placeholder="Palabra o referencia…"
            className="min-w-[12rem] flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
          <Button onClick={search} loading={loading}>
            Buscar
          </Button>
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </Card>

      {isReference && results.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Resultado por referencia bíblica
        </p>
      ) : null}

      {hasMore && (
        <p className="text-xs text-muted-foreground">
          Se muestran los primeros {results.length} resultados. Afina la búsqueda para ver otros.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 w-full">
        {results.map((v) => (

          <Card
            key={`${v.bookId}-${v.chapter}-${v.verse}`}
            className="cursor-pointer transition-colors hover:bg-accent/50"
            onClick={() => onOpenVerse(v.bookId, v.chapter, bibleId, v.verse)}
          >
            <p className="text-xs font-bold text-primary">
              {v.bookName} {v.chapter}:{v.verse}
            </p>
            <p className="mt-2 font-serif text-foreground">{v.text}</p>
          </Card>
        ))}
        {searched && results.length === 0 ? (
          <p className="text-muted-foreground">Sin resultados.</p>
        ) : null}
      </div>
    </div>
  );
}
