"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { Editor } from "@tiptap/core"
import { ArrowDown, ArrowUp, CheckSquare, Link2, ListTree, Minimize2, Scan, Search, X } from "lucide-react"
import { documentOutline, highlight, matches, replaceHits } from "@/lib/tiptap/review"

type Panel = "search" | "outline" | "link"
type Props = { editor:Editor; focus:boolean; toggleFocus:()=>void; active:Panel|null; setActive:(tab:Panel|null)=>void }
export function ReviewTools({editor,focus,toggleFocus,active,setActive}:Props) {
  const [query,setQuery] = useState("")
  const [replacement,setReplacement] = useState("")
  const [index,setIndex] = useState(0)
  const [link,setLink] = useState("")
  const [invalid,setInvalid] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const doc = editor.state.doc
  const outline = useMemo(() => documentOutline(doc),[doc])
  const tasks = outline.filter(item => item.task)
  const hits = useMemo(() => active === "search" ? matches(doc,query) : [],[doc,query,active])
  const current = hits.length ? Math.min(index,hits.length-1) : 0
  const move = (amount:number) => { if(hits.length) setIndex((current+amount+hits.length)%hits.length) }
  function change(tab:Panel|null) {
    setActive(tab)
    if (tab==="link") {
      setLink(editor.getAttributes("link").href || "")
      setInvalid(false)
    } else if (tab==="search") {
      const {from,to}=editor.state.selection
      if (from!==to && to-from < 160) setQuery(doc.textBetween(from,to," "))
      setIndex(0)
    } else if (!tab) editor.commands.focus()
    if (tab) requestAnimationFrame(() => { input.current?.focus(); input.current?.select() })
  }
  useEffect(() => {
    if (active !== "search") return
    highlight(editor,hits,current)
  },[active,current,editor,hits])
  useEffect(() => {
    if(active==="search") return () => { if(!editor.isDestroyed) highlight(editor,[],-1) }
  },[active,editor])
  useEffect(() => {
    function keys(event:KeyboardEvent) {
      if (document.querySelector("dialog[open]") || event.isComposing) return
      const key = event.key.toLowerCase()
      if (key==="escape") {
        if (active) change(null)
        else if (focus) toggleFocus()
      }
      if (!event.ctrlKey && !event.metaKey) return
      if (["f","h","k"].includes(key)) {
        event.preventDefault()
        change(key==="k" ? "link" : "search")
      }
    }
    window.addEventListener("keydown",keys)
    return () => window.removeEventListener("keydown",keys)
  })
  function replace(all:boolean) {
    if (!hits.length || (all && hits.length > 1 && !confirm("¿Reemplazar " + hits.length + " coincidencias? Podrás deshacer el cambio."))) return
    replaceHits(editor, all ? hits : [hits[current]], replacement)
    if(all) setIndex(0)
  }
  function applyLink() {
    const raw = link.trim()
    const href = /^(https?:\/\/|mailto:|tel:)/i.test(raw) ? raw : "https://" + raw
    if (!raw || /\s/.test(raw) || (/^[a-z][\w+.-]*:/i.test(raw) && raw!==href)) return setInvalid(true)
    try {
      const url = new URL(href)
      if (url.username || url.password || !/^(https?:|mailto:|tel:)$/.test(url.protocol)) return setInvalid(true)
    } catch { return setInvalid(true) }
    const chain = editor.chain().focus()
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain.insertContent({ type:"text", text:raw, marks:[{type:"link",attrs:{href}}] }).unsetLink().run()
    } else chain.extendMarkRange("link").setLink({href}).run()
    change(null)
  }
  return <>
    <div className="nw-tail">
      <button type="button" aria-pressed={active==="outline"} onClick={() => change(active==="outline"?null:"outline")}><ListTree/>Índice
        {tasks.length>0 && <small>{tasks.filter(t=>t.checked).length}/{tasks.length}</small>}</button>
      <button type="button" aria-pressed={active==="search"} title="Buscar y reemplazar (Ctrl+F)" onClick={()=> change(active==="search"?null:"search")}><Search/>Buscar</button>
      <button type="button" aria-pressed={active==="link"} title="Insertar enlace (Ctrl+K)" onClick={()=> change(active==="link"?null:"link")}><Link2/>Enlace</button>
      <button type="button" aria-pressed={focus} onClick={toggleFocus}>{focus?<Minimize2/>:<Scan/>}{focus?"Salir":"Enfoque"}</button>
    </div>
    {active && <div className="nw-panel" role="region" aria-label="Revisar documento">
      <button type="button" className="nw-dismiss" aria-label="Cerrar panel" onClick={()=>change(null)}><X/></button>
      {active==="search" && <div className="nw-search">
        <div><input ref={input} type="search" value={query} placeholder="Buscar en el texto" aria-label="Buscar en el texto"
          onChange={e=>{setQuery(e.target.value); setIndex(0)}} onKeyDown={e=>{if(e.key==="Enter")move(e.shiftKey?-1:1)}}/>
          <span role="status">{hits.length? (current+1)+" / "+hits.length:query?"Sin resultados":""}</span>
          <button disabled={!hits.length} aria-label="Anterior" onClick={()=>move(-1)}><ArrowUp/></button>
          <button disabled={!hits.length} aria-label="Siguiente" onClick={()=>move(1)}><ArrowDown/></button></div>
        <div><input value={replacement} placeholder="Reemplazar por" aria-label="Reemplazar por" onChange={e=>setReplacement(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")replace(false)}}/>
          <button disabled={!hits.length} onClick={()=>replace(false)}>Reemplazar</button>
          <button disabled={!hits.length} aria-label="Reemplazar todo" onClick={()=>replace(true)}>Todo</button></div>
      </div>}
      {active==="link" && <div className="nw-link">
        <input ref={input} type="url" placeholder="https://…" aria-label="Dirección del enlace" value={link} onChange={e=>{setInvalid(false);setLink(e.target.value)}} onKeyDown={e=>{if(e.key==="Enter")applyLink()}}/>
        <button onClick={applyLink}>Aplicar</button>
        {editor.isActive("link") && <button onClick={()=>{editor.chain().focus().extendMarkRange("link").unsetLink().run();change(null)}}>Quitar</button>}
        {invalid && <span role="alert">Revisa la dirección del enlace.</span>}
      </div>}
      {active==="outline" && <nav aria-label="Títulos y tareas">
        {!outline.length && <p>Usa los estilos de título o añade una lista de tareas para navegar por esta nota.</p>}
        {outline.map(item=><button key={item.pos} style={{ paddingInlineStart: item.level*10 }}
          onClick={()=>{
            const el=editor.view.nodeDOM(item.pos)
            change(null)
            editor.commands.focus(item.pos+(item.task?2:1))
            if(el instanceof HTMLElement) requestAnimationFrame(()=>el.scrollIntoView({block:"center"}))
          }}>{item.task?<CheckSquare className={item.checked?"opacity-40":""}/>:<small>H{item.level}</small>}
          <span className={item.checked?"truncate line-through":"truncate"}>{item.title}</span></button>)}
      </nav>}
    </div>}
  </>
}
