import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import type { Editor } from "@tiptap/react";
import { Button } from "@/components/ui/Button";
import { matches, outline, replaceRanges, showMatches } from "@/lib/tiptap/navigation";

type Props = { editor: Editor; close: () => void };
const field = "rounded-lg min-w-0 w-full border border-input bg-card px-2 py-2 text-sm text-foreground";

export function FindPanel({ editor, close }: Props) {
  const [query, setQuery] = useState(() => {
    const { from, to } = editor.state.selection;
    return editor.state.doc.textBetween(from, to, " ").slice(0, 180);
  });
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [index, setIndex] = useState(0);
  const [notice, setNotice] = useState("");
  const doc = editor.state.doc;
  const ranges = useMemo(() => matches(doc, query, caseSensitive), [doc, query, caseSensitive]);
  const active = index < ranges.length ? index : 0;
  const jump = (delta: number) => {
    if (ranges.length) setIndex((active + ranges.length + delta) % ranges.length);
  };
  useEffect(() => { showMatches(editor, ranges, active); }, [editor, ranges, active]);
  useEffect(() => () => showMatches(editor, [], 0), [editor]);

  function replace(all: boolean) {
    const selected = all ? ranges : ranges.slice(active, active + 1);
    replaceRanges(editor, selected, replacement);
    const next = matches(editor.state.doc, query, caseSensitive);
    const end = selected[0].from + replacement.length;
    setIndex(all ? 0 : Math.max(0, next.findIndex(range => range.from >= end)));
    setNotice(selected.length === 1 ? "Un reemplazo." : `${selected.length} reemplazos.`);
  }

  return (
    <div className="note-find">
      <div className="flex min-w-60 flex-1 items-center gap-1">
        <input autoFocus className={field} aria-label="Buscar en la nota" placeholder="Buscar en la nota"
          value={query} onChange={e => { setQuery(e.target.value); setIndex(0); setNotice(""); }}
          onKeyDown={e => { if (e.key === "Enter") jump(e.shiftKey ? -1 : 1); }} />
        <output className="whitespace-nowrap px-1 text-xs">{ranges.length ? `${active + 1} de ${ranges.length}` : "0 de 0"}</output>
        <button className="note-icon-btn" aria-label="Anterior" disabled={!ranges.length} onClick={() => jump(-1)}><ChevronUp size={16}/></button>
        <button className="note-icon-btn" aria-label="Siguiente" disabled={!ranges.length} onClick={() => jump(1)}><ChevronDown size={16}/></button>
        <button className="note-icon-btn" aria-pressed={caseSensitive} title="Distinguir mayúsculas" aria-label="Distinguir mayúsculas"
          onClick={() => { setCaseSensitive(!caseSensitive); setIndex(0); }}>Aa</button>
      </div>
      <div className="flex min-w-64 flex-1 items-center gap-1">
        <input className={field} aria-label="Reemplazar por" placeholder="Reemplazar por" value={replacement}
          onChange={e => setReplacement(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && ranges.length) replace(false); }}/>
        <Button size="sm" variant="outline" disabled={!ranges.length} onClick={() => replace(false)}>Reemplazar</Button>
        <Button size="sm" disabled={!ranges.length} aria-label="Reemplazar todo" onClick={() => replace(true)}>Todo</Button>
        <button className="note-icon-btn" aria-label="Cerrar búsqueda" onClick={close}><X size={16}/></button>
      </div>
      <p className="basis-full text-xs text-muted-foreground" role="status">
        {notice && <>{notice} <button className="font-semibold text-primary" onClick={() => { editor.commands.undo(); setNotice(""); }}>Deshacer</button> · </>}
        Busca en texto editable. Las citas bíblicas y definiciones se conservan intactas.
      </p>
    </div>
  );
}

export function OutlinePanel({ editor, close }: Props) {
  const doc = editor.state.doc;
  const sections = useMemo(() => outline(doc), [doc]);
  const current = sections.filter(s => s.position <= editor.state.selection.from).at(-1);
  return (
    <aside className="note-outline" aria-label="Índice de la nota">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-serif text-lg font-semibold">Índice</h2>
        <button className="note-icon-btn" aria-label="Cerrar índice" onClick={close}><X size={16}/></button>
      </div>
      {sections.length ? sections.map(s => (
        <button key={s.position} type="button" aria-current={current === s ? "location" : undefined}
          style={{ paddingLeft: `${.5 + (s.level - 1) * .65}rem` }}
          onClick={() => {
            editor.chain().focus().setTextSelection(s.position).run();
            const node = editor.view.nodeDOM(s.position - 1);
            if (node instanceof HTMLElement) node.scrollIntoView({ block: "start" });
          }}>{s.title}</button>
      )) : <p className="text-sm text-muted-foreground">Aplica un estilo de título desde Inicio para crear el índice.</p>}
    </aside>
  );
}
