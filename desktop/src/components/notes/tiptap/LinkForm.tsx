import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { Button } from "@/components/ui/Button";
import { safeLink } from "@/lib/tiptap/rawElement";

export function LinkForm({ editor, close }: { editor: Editor; close: () => void }) {
  const active = editor.isActive("link");
  const [url, setUrl] = useState(editor.getAttributes("link").href || "");
  const [error, setError] = useState(false);
  function save() {
    const href = url.trim();
    if (!safeLink(href)) { setError(true); return; }
    const chain = editor.chain().focus();
    if (!active && editor.state.selection.empty) {
      chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    } else chain.extendMarkRange("link").setLink({ href }).run();
    close();
  }
  return <form className="note-find" onSubmit={e => { e.preventDefault(); save(); }}>
    <input type="text" autoFocus className="min-w-48 flex-1 rounded-lg border border-input bg-card px-3 py-2 text-sm"
      value={url} aria-label="Dirección del enlace" placeholder="https://ejemplo.com" onChange={e => setUrl(e.target.value)}/>
    <Button size="sm" type="submit">Aplicar enlace</Button>
    {active && <Button size="sm" variant="outline" onClick={() => {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      close();
    }}>Quitar enlace</Button>}
    <Button size="sm" variant="ghost" onClick={close}>Cancelar</Button>
    {error && <p role="alert" className="basis-full text-xs text-destructive">Usa una dirección completa de web, correo o teléfono.</p>}
  </form>;
}
