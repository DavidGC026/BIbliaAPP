import type { Editor } from "@tiptap/react";
import { DOMSerializer } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import { htmlToPlain } from "@/lib/notebookCovers";
import { RibbonButton as Tool } from "./RibbonButton";

export function BlockActions({ editor, allowDelete }: { editor: Editor; allowDelete?: boolean }) {
  const { state, view } = editor;
  const { $from } = state.selection;
  const index = $from.index(0);
  const doc = state.doc;
  const block = doc.maybeChild(index);
  if (!block || !["verseBlock", "dictBlock", "imageBlock", "table"].includes(block.type.name)) return null;
  const from = $from.depth ? $from.before(1) : $from.pos;
  const to = from + block.nodeSize;
  function erase() {
    if (editor.isDestroyed || editor.state.doc !== doc) return;
    view.dispatch(editor.state.tr.delete(from, to).scrollIntoView());
  }
  function move(delta: number) {
    const sibling = doc.child(index + delta);
    const tr = state.tr.delete(from, to);
    const position = from + delta * sibling.nodeSize;
    tr.insert(position, block!);
    tr.setSelection(NodeSelection.create(tr.doc, position));
    view.dispatch(tr.scrollIntoView());
    editor.commands.focus();
  }
  async function copy(cut: boolean) {
    const node = DOMSerializer.fromSchema(state.schema).serializeNode(block!) as HTMLElement;
    const html = node.outerHTML;
    try {
      if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([htmlToPlain(html)], { type: "text/plain" }),
        })]);
      } else {
        if (cut) throw new Error();
        await navigator.clipboard.writeText(htmlToPlain(html));
      }
      if (cut) erase();
    } catch { alert("No se pudo copiar el bloque. El contenido sigue en la nota."); }
  }
  return <>
    <Tool title="Mover arriba" disabled={index === 0} onClick={() => move(-1)}>Subir</Tool>
    <Tool title="Mover abajo" disabled={index + 1 === doc.childCount} onClick={() => move(1)}>Bajar</Tool>
    <Tool title="Copiar bloque" onClick={() => void copy(false)}>Copiar</Tool>
    <Tool title="Cortar bloque" onClick={() => void copy(true)}>Cortar</Tool>
    {allowDelete && <Tool title="Eliminar bloque" onClick={erase}>Eliminar</Tool>}
  </>;
}
