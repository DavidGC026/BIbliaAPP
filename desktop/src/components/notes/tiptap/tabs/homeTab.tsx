import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Eraser, Highlighter, Italic,
  List, ListChecks, ListOrdered, Quote, Redo2, Strikethrough, Underline, Undo2,
} from "lucide-react";
import { RibbonSelect } from "../../ribbon/RibbonControls";
import { RibbonButton as Tool, RibbonDivider } from "../RibbonButton";
import type { RibbonTab } from "../ribbonTypes";

const alignments = [
  ["left", "Alinear a la izquierda", AlignLeft],
  ["center", "Centrar", AlignCenter],
  ["right", "Alinear a la derecha", AlignRight],
  ["justify", "Justificar", AlignJustify],
] as const;

export const homeTab: RibbonTab = {
  id: "inicio", label: "Inicio", icon: "edit", contextual: false, matches: () => true,
  render: ({ editor }) => {
    const chain = () => editor.chain().focus();
    const style = editor.getAttributes("textStyle");
    const heading = editor.getAttributes("heading");
    return <>
      <Tool title="Deshacer" disabled={!editor.can().undo()} onClick={() => chain().undo().run()}><Undo2/></Tool>
      <Tool title="Rehacer" disabled={!editor.can().redo()} onClick={() => chain().redo().run()}><Redo2/></Tool>
      <RibbonDivider/>
      <RibbonSelect label="Estilo de párrafo" value={String(heading.level || "")}
        options={[{ value: "", label: "Normal" }, ...[1, 2, 3, 4, 5, 6].map(n => ({ value: String(n), label: `Título ${n}` }))]}
        onChange={n => n ? chain().setHeading({ level: Number(n) as 1|2|3|4|5|6 }).run() : chain().setParagraph().run()}/>
      <RibbonSelect label="Tamaño de letra" value={style.fontSize || ""}
        options={[{ value: "", label: "Tamaño" }, ...[10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64].map(n => ({ value: n + "px", label: String(n) }))]}
        onChange={size => size ? chain().setFontSize(size).run() : chain().unsetFontSize().run()}/>
      <RibbonDivider/>
      <Tool title="Negrita" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()}><Bold/></Tool>
      <Tool title="Cursiva" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()}><Italic/></Tool>
      <Tool title="Subrayado" active={editor.isActive("underline")} onClick={() => chain().toggleUnderline().run()}><Underline/></Tool>
      <Tool title="Tachado" active={editor.isActive("strike")} onClick={() => chain().toggleStrike().run()}><Strikethrough/></Tool>
      <Tool title="Resaltador" active={!!style.backgroundColor}
        onClick={() => style.backgroundColor ? chain().unsetBackgroundColor().run() : chain().setBackgroundColor("#fde68a").run()}><Highlighter/></Tool>
      <RibbonDivider/>
      <Tool title="Lista de tareas" active={editor.isActive("taskList")} onClick={() => chain().toggleTaskList().run()}><ListChecks/></Tool>
      <Tool title="Lista con viñetas" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()}><List/></Tool>
      <Tool title="Lista numerada" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()}><ListOrdered/></Tool>
      <Tool title="Cita" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()}><Quote/></Tool>
      <RibbonDivider/>
      {alignments.map(([name, label, Glyph]) =>
        <Tool key={name} title={label} active={editor.isActive({ textAlign: name })} onClick={() => chain().setTextAlign(name).run()}><Glyph/></Tool>)}
      <RibbonSelect label="Interlineado" value={style.lineHeight || ""}
        options={[{ value: "", label: "Interlineado" }, ...["1", "1.15", "1.5", "1.75", "2", "2.5", "3"].map(n => ({ value: n, label: n }))]}
        onChange={n => n ? chain().setLineHeight(n).run() : chain().unsetLineHeight().run()}/>
      <Tool title="Quitar formato de texto" onClick={() => chain().unsetAllMarks().run()}><Eraser/></Tool>
    </>;
  },
};
