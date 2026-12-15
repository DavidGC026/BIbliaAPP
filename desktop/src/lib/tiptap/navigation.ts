import { Extension, type Editor, type Range } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export function outline(doc: Node) {
  const headings: { title: string; position: number; level: number }[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "heading" && node.textContent.trim()) {
      headings.push({ title: node.textContent.trim(), position: pos + 1, level: node.attrs.level });
    }
  });
  return headings;
}

/** Un cambio de formato no rompe una palabra. Un salto de línea, una celda,
 * un párrafo o una referencia bíblica sí delimitan una búsqueda. */
export function matches(doc: Node, query: string, exactCase = false) {
  const ranges: Range[] = [];
  if (!query) return ranges;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(escaped, exactCase ? "gu" : "giu");
  doc.descendants((block, pos) => {
    if (!block.isTextblock) return;
    let text = "";
    let start = pos + 1;
    function flush() {
      for (const hit of text.matchAll(pattern)) {
        const from = start + hit.index!;
        ranges.push({ from, to: from + hit[0].length });
      }
      text = "";
    }
    block.forEach((child, offset) => {
      if (child.isText) text += child.text;
      else {
        flush();
        start = pos + offset + child.nodeSize + 1;
      }
    });
    flush();
    return false;
  });
  return ranges;
}

/** Una sola transacción, en sentido inverso. Mantener el formato del primer
 * carácter, incluso si hay texto adyacente con otro color o vínculo. */
export function replaceRanges(editor: Editor, ranges: Range[], replacement: string) {
  if (!ranges.length) return;
  const tr = closeHistory(editor.state.tr);
  for (const { from, to } of [...ranges].reverse()) {
    if (!replacement) tr.delete(from, to);
    else {
      const marks = tr.doc.resolve(from).nodeAfter?.marks;
      tr.replaceWith(from, to, editor.schema.text(replacement, marks));
    }
  }
  editor.view.dispatch(tr);
  editor.view.dispatch(closeHistory(editor.state.tr));
}

const key = new PluginKey<DecorationSet>("noteSearch");

export const SearchDecorations = Extension.create({
  name: "noteSearch",
  addProseMirrorPlugins: () => [new Plugin<DecorationSet>({
    key,
    state: {
      init: () => DecorationSet.empty,
      apply: (tr, previous) => tr.getMeta(key) ?? (tr.docChanged ? DecorationSet.empty : previous),
    },
    props: { decorations: state => key.getState(state) },
  })],
});

export function showMatches(editor: Editor, ranges: Range[], index: number) {
  if (editor.isDestroyed) return;
  const decorations = ranges.map(({ from, to }, i) =>
    Decoration.inline(from, to, { class: i === index ? "note-hit-current" : "note-hit" }),
  );
  const { state, view } = editor;
  view.dispatch(state.tr.setMeta(key, DecorationSet.create(state.doc, decorations)));
  view.dom.querySelector(".note-hit-current")?.scrollIntoView({ block: "nearest" });
}
