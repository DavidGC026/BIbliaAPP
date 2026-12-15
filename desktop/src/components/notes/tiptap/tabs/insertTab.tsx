import { BookOpen, BookText, Image, Link, Minus, Table } from "lucide-react";
import { RibbonButton as Tool } from "../RibbonButton";
import type { RibbonTab } from "../ribbonTypes";
import { BlockActions } from "../BlockActions";

export const insertTab: RibbonTab = {
  id: "insertar", label: "Insertar", icon: "add", contextual: false, matches: () => true,
  render: ({ editor, onVerse, onDictionary, onPickImage, onPickTable, onLink, onBackground, background }) => (
    <>
      <Tool title="Insertar tabla" onClick={onPickTable}><Table/> Tabla</Tool>
      <Tool title="Insertar imagen" onClick={() => onPickImage()}><Image/> Imagen</Tool>
      <Tool title="Insertar o editar enlace" onClick={onLink} active={editor.isActive("link")}><Link/> Enlace</Tool>
      <Tool title="Insertar versículo" onClick={onVerse}><BookOpen/> Versículo</Tool>
      <Tool title="Insertar entrada de diccionario Strong" onClick={onDictionary}><BookText/> Strong</Tool>
      <Tool title="Insertar separador" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus/> Separador</Tool>
      <Tool title="Insertar imagen de fondo" onClick={() => onPickImage(true)}>Imagen de fondo</Tool>
      <Tool title="Activar o desactivar el movimiento de fondos" active={background} onClick={onBackground}>Mover fondos</Tool>
    </>
  ),
};

export const referenceTab: RibbonTab = {
  id: "reference", label: "Referencia", icon: "bible", contextual: true,
  matches: editor => editor.isActive("verseBlock") || editor.isActive("dictBlock"),
  render: ({ editor }) => <BlockActions editor={editor} allowDelete/>,
};
