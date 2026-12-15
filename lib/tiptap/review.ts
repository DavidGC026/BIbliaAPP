import { Extension, type Editor } from "@tiptap/core"
import type { Node } from "@tiptap/pm/model"
import { closeHistory } from "@tiptap/pm/history"
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

export type Hit = { from: number; to: number }
export type OutlineItem = { pos: number; title: string; level: number; task: boolean; checked: boolean }

export function documentOutline(doc: Node) {
  const items: OutlineItem[] = []
  doc.descendants((node, pos) => {
    const task = node.type.name === "taskItem"
    if (task || node.type.name === "heading") {
      items.push({ pos, task, checked: !!node.attrs.checked, level: node.attrs.level || 1,
        title: (task ? node.firstChild : node)?.textContent.trim() || (task ? "Tarea sin texto" : "Sin título") })
    }
  })
  return items
}

const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/** Reúne tramos de formato sin cruzar imágenes, saltos, citas atómicas ni celdas. */
export function matches(doc: Node, query: string): Hit[] {
  const hits: Hit[] = []
  const key = fold(query)
  if (!key.trim()) return hits
  doc.descendants((block, pos) => {
    if (!block.isTextblock) return
    let text = ""
    const offsets: number[] = []
    function flush() {
      if (!text) return
      for (let i = text.indexOf(key); i !== -1; i = text.indexOf(key, i + key.length)) {
        hits.push({ from:offsets[i], to:offsets[i+key.length] })
      }
      text = ""
      offsets.length = 0
    }
    block.forEach((child, offset) => {
      if (!child.isText) { flush(); return }
      let at = pos + 1 + offset
      const raw = child.text || ""
      for (const char of raw) {
        const c = fold(char)
        for (let i=0; i<c.length; i++) offsets[text.length+i] = at
        text += c
        at += char.length
        offsets[text.length] = at
      }
    })
    flush()
    return false
  })
  return hits
}

const reviewKey = new PluginKey<DecorationSet>("noteReview")
export const ReviewHighlights = Extension.create({
  name: "reviewHighlights",
  addProseMirrorPlugins() {
    return [new Plugin({
      key: reviewKey,
      state: {
        init: () => DecorationSet.empty,
        apply(tr, previous) {
          const meta = tr.getMeta(reviewKey) as { hits: Hit[]; index: number } | undefined
          if (!meta) return tr.docChanged ? DecorationSet.empty : previous
          return DecorationSet.create(tr.doc, meta.hits.map(({from,to},i) =>
            Decoration.inline(from,to,{class: i === meta.index ? "nw-found nw-current" : "nw-found"})))
        },
      },
      props: { decorations: state => reviewKey.getState(state) },
    })]
  },
})

export function highlight(editor: Editor, hits: Hit[], index: number) {
  if (editor.isDestroyed) return
  editor.view.dispatch(editor.state.tr.setMeta(reviewKey, { hits, index }).setMeta("addToHistory",false))
  if (hits[index]) editor.view.dom.querySelector(".nw-current")?.scrollIntoView({block:"center",inline:"nearest"})
}

export function replaceHits(editor: Editor, hits: Hit[], text: string) {
  if (!hits.length) return
  const tr = closeHistory(editor.state.tr)
  for (const {from,to} of [...hits].reverse()) {
    const marks = tr.doc.resolve(from).nodeAfter?.marks ?? []
    if (text) tr.replaceWith(from,to,editor.schema.text(text, marks))
    else tr.delete(from,to)
  }
  tr.setSelection(TextSelection.create(tr.doc, hits[0].from + text.length))
  editor.view.dispatch(tr.scrollIntoView())
  editor.view.dispatch(closeHistory(editor.state.tr))
}
