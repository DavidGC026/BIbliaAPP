"use client"
import { useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { ChevronLeft, Copy, History, X } from "lucide-react"
import { fetchNotebooks } from "./use-notebook-editor"
import { NoteContent } from "../note-rich-editor"
import { stripNotePreview } from "@/lib/notebook-covers"

type Version = { id: number; title: string; savedAt: string; excerpt?: string; content?: string }
type Props = { noteId: number; userId: number; onClose: () => void; onCopy: (title: string, html: string) => Promise<void> }

export function HistoryDialog({ noteId, userId, onClose, onCopy }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [version, setVersion] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState("")
  const path = "/api/notebooks/versions?note=" + noteId + (version ? "&version="+version : "")
  const { data, error, mutate } = useSWR<{ versions: Version[] }>([path, userId], fetchNotebooks)
  const current = version && data?.versions.find(v => v.id === version)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="nl-dialog nl-history" aria-label="Historial de versiones"
    onCancel={e => { if (busy) e.preventDefault() }} onClose={onClose}>
    <header>
      {version && <button disabled={busy} aria-label="Volver al historial" onClick={() => {setVersion(undefined); setProblem("")}}><ChevronLeft/></button>}
      <History/><strong>{current ? current.title : "Historial de versiones"}</strong>
      <button disabled={busy} aria-label="Cerrar" onClick={onClose}><X/></button>
    </header>
    {error ? <button onClick={() => void mutate()}>No se pudo conectar. Reintentar</button> :
     !data ? <p>Cargando…</p> : !version ? <>
       <p>Se conservan hasta 20 versiones anteriores. Abre una para recuperarla en una copia.</p>
       {!data.versions.length && <p>Aquí verás el texto anterior después de guardar cambios.</p>}
       {data.versions.map(v => <button key={v.id} onClick={() => setVersion(v.id)}>
         <div className="min-w-0">
           <small>{new Date(v.savedAt).toLocaleString("es-MX")}</small>
           <div className="truncate font-semibold">{v.title}</div>
           <div className="line-clamp-2 text-muted-foreground">{stripNotePreview(v.excerpt || "")}</div>
         </div>
       </button>)}
     </> : !current ? <p>Esta versión ya no está disponible.</p> : <>
       <button className="nl-recover" disabled={busy || current.content === undefined} onClick={async () => {
         setBusy(true)
         try { await onCopy(current.title,current.content ?? "") }
         catch (e) { setProblem(e instanceof Error ? e.message : "No se pudo recuperar la versión.") }
         finally { setBusy(false) }
       }}><Copy/> {busy ? "Creando copia…" : "Recuperar como copia"}</button>
       {problem && <p role="alert">{problem}</p>}
       <NoteContent content={current.content ?? ""} />
     </>}
  </dialog>
}
