import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { Eye, FilePenLine, ListTree, Maximize2, Minimize2, Search, X } from "lucide-react";
import { countTasks } from "../../../../../lib/note-workspace";
import { buildNoteExtensions } from "@/lib/tiptap/extensions";
import { getNoteFontFamily } from "@/lib/notePreferences";
import { htmlToPlain } from "@/lib/notebookCovers";
import { formatDictionaryHtml } from "@/lib/dictionary";
import { buildTableBlockHtml } from "@/lib/noteEditorBlocks";
import { downloadWord, noteImage, printNote, shareNote } from "@/lib/noteFiles";
import type { NewNoteData } from "@/lib/noteWorkspace";
import { InsertDictionaryModal } from "@/components/InsertDictionaryModal";
import { InsertVerseModal } from "@/components/InsertVerseModal";
import { TablePickerDialog } from "../TablePickerDialog";
import { NoteEditorShell } from "../editor-shell/NoteEditorShell";
import { NoteHeaderBar } from "../editor-shell/NoteHeaderBar";
import { useNoteSession } from "../editor-shell/useNoteSession";
import { Ribbon } from "./Ribbon";
import { FindPanel, OutlinePanel } from "./DocumentNavigator";
import { LinkForm } from "./LinkForm";
import { useBackgroundDrag } from "./useBackgroundDrag";

type Props = {
  initial: NewNoteData;
  notebookId: number;
  noteId: number | null;
  onBack: () => void;
};

type Panel = "find" | "link" | "verse" | "dictionary" | "table";

export function TiptapNoteEditor({ initial, notebookId, noteId, onBack }: Props) {
  const session = useNoteSession(notebookId, noteId, initial, onBack);
  const { title, html } = session.note;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [focus, setFocus] = useState(false);
  const [preview, setPreview] = useState(false);
  const [outline, setOutline] = useState(false);
  const [background, setBackground] = useState(false);
  const [notice, setNotice] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const asBackground = useRef(false);
  const extensions = useMemo(buildNoteExtensions, []);
  const editor = useEditor({
    extensions,
    content: initial.html,
    shouldRerenderOnTransaction: true,
    autofocus: noteId === null && !initial.html ? "start" : false,
    editorProps: {
      attributes: {
        class: "note-rich note-editor-surface",
        role: "textbox", "aria-label": "Cuerpo de la nota", "aria-multiline": "true",
        spellcheck: "true", lang: "es",
      },
      handleClick: (_view, _pos, event) => {
        if ((event.target as Element)?.closest("a")) event.preventDefault();
        return false;
      },
    },
    onUpdate: ({ editor: instance }) => session.change({ html: instance.getHTML() }),
  });
  const stats = useMemo(() => {
    const plain = htmlToPlain(html);
    return { words: plain ? plain.split(/\s+/).length : 0, chars: plain.length, ...countTasks(html) };
  }, [html]);
  const family = getNoteFontFamily(session.fontId);
  const documentTitle = title.trim() || "Nota";

  useBackgroundDrag(editor, background && !preview);
  useEffect(() => {
    editor?.setEditable(!preview && !session.removing, false);
  }, [editor, preview, session.removing]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (panel === "verse" || panel === "table" || panel === "dictionary") return;
      if (e.key === "Escape") {
        if (panel) setPanel(null);
        else if (focus) setFocus(false);
        else if (background) setBackground(false);
        else if (preview) setPreview(false);
        return;
      }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if ((key === "f" && !e.shiftKey) || key === "h") {
        e.preventDefault();
        setPreview(false);
        setPanel("find");
      } else if (key === "k" && editor?.isFocused && !preview) {
        e.preventDefault();
        setPanel("link");
      } else if (key === "f10" || (key === "f" && e.shiftKey)) {
        e.preventDefault();
        setFocus(previous => !previous);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [editor, panel, preview, focus, background]);

  if (!editor) return null;
  const close = () => setPanel(null);
  const insert = (content: string) => editor.chain().focus().insertContent(content).run();
  async function perform(action: () => Promise<string | void> | void) {
    setNotice("");
    try {
      const result = await action();
      if (result) setNotice(result);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "No se pudo completar la acción.");
    }
  }

  const header = <NoteHeaderBar title={title} onTitleChange={value => session.change({ title: value })}
    saveState={session.status} wordCount={stats.words} onBack={session.back} onSave={session.save}
    canDelete={session.canDelete} onDelete={session.remove} busy={session.removing}
    onShare={() => void perform(() => shareNote(documentTitle, editor.getHTML()))}
    onExportPdf={() => void perform(() => printNote(documentTitle, editor.getHTML(), family))}
    onExportWord={() => void perform(() => downloadWord(documentTitle, editor.getHTML()))}
    extras={<>
      <button className="note-icon-btn" title="Índice de la nota" aria-label="Índice de la nota"
        aria-pressed={outline} onClick={() => setOutline(!outline)}><ListTree size={17}/></button>
      <button className="note-icon-btn" title="Buscar y reemplazar (Ctrl+F)" aria-label="Buscar y reemplazar"
        aria-pressed={panel === "find"} onClick={() => { setPreview(false); setPanel(panel === "find" ? null : "find"); }}><Search size={17}/></button>
      <button className="note-icon-btn" aria-label={preview ? "Editar" : "Vista previa"} title={preview ? "Editar" : "Vista previa"}
        aria-pressed={preview} onClick={() => { close(); setPreview(!preview); }}>
        {preview ? <FilePenLine size={17}/> : <Eye size={17}/>}
      </button>
      <button className="note-icon-btn" aria-label={focus ? "Salir de concentración" : "Modo concentración"}
        title={focus ? "Salir de concentración (Esc)" : "Modo concentración"}
        aria-pressed={focus} onClick={() => setFocus(!focus)}>
        {focus ? <Minimize2 size={17}/> : <Maximize2 size={17}/>}
      </button>
    </>}/>;

  return (
    <div className={focus ? "notes-focus" : "h-full"}>
      <NoteEditorShell header={header} ribbon={<>
        {!focus && !preview && <Ribbon editor={editor} fontId={session.fontId} onFont={session.changeFont}
          onVerse={() => setPanel("verse")} onDictionary={() => setPanel("dictionary")}
          onLink={() => setPanel("link")} onPickTable={() => setPanel("table")}
          onPickImage={bg => { asBackground.current = !!bg; upload.current?.click(); }}
          background={background} onBackground={() => setBackground(!background)}/>}
        {panel === "find" && <FindPanel editor={editor} close={close}/>}
        {panel === "link" && <LinkForm editor={editor} close={close}/>}
        {background && !preview && <button className="bg-accent p-2 text-xs" onClick={() => setBackground(false)}>
          Arrastra una imagen de fondo · Terminar
        </button>}
        {session.limited && <p role="alert" className="bg-accent px-4 py-2 text-sm">
          No hay espacio para el borrador local. Espera a que termine el guardado antes de salir.
        </p>}
        {session.error && <p role="alert" className="bg-destructive/10 px-4 py-2 text-sm text-destructive">{session.error}</p>}
        {notice && <div className="flex items-center justify-between gap-2 bg-accent px-4 py-1 text-sm" role="status">
          {notice} <button className="note-icon-btn" aria-label="Cerrar aviso" onClick={() => setNotice("")}><X size={15}/></button>
        </div>}
      </>}>
        <div className="note-desk">
          {outline && <OutlinePanel editor={editor} close={() => setOutline(false)}/>}
          <div className="note-page-scroll">
            <EditorContent editor={editor} className="note-sheet" style={{ fontFamily: family }}/>
          </div>
        </div>
        <footer className="note-stats">
          <span>{stats.words} {stats.words === 1 ? "palabra" : "palabras"}</span>
          <span>{stats.chars} caracteres</span>
          {stats.words > 0 && <span>{Math.ceil(stats.words / 210)} min de lectura</span>}
          {stats.total > 0 && <span>{stats.done} de {stats.total} tareas completadas</span>}
          {preview && <strong>Vista previa</strong>}
        </footer>
        <input hidden type="file" ref={upload} accept="image/*" onChange={e => {
          const file = e.target.files?.[0];
          const bg = asBackground.current;
          e.target.value = "";
          if (!file) return;
          void perform(async () => {
            const src = await noteImage(file);
            if (editor.isDestroyed) return;
            editor.chain().focus().insertContent({
              type: "imageBlock", attrs: { src, alt: file.name, background: bg },
            }).run();
            if (bg) setBackground(true);
          });
        }}/>
        <InsertVerseModal open={panel === "verse"} onClose={close} onInsert={insert}/>
        <InsertDictionaryModal open={panel === "dictionary"} onClose={close} onInsert={entry => insert(formatDictionaryHtml(entry))}/>
        <TablePickerDialog open={panel === "table"} onClose={close} onInsert={({ columns, rows, withHeader }) => {
          close();
          insert(buildTableBlockHtml(columns, rows, withHeader));
        }}/>
      </NoteEditorShell>
    </div>
  );
}
