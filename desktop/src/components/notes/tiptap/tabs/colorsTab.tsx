import { useState } from "react";
import { RibbonSelect, RibbonSwatch } from "../../ribbon/RibbonControls";
import { RibbonButton, RibbonDivider } from "../RibbonButton";
import { getFavoriteNoteColors, saveFavoriteNoteColors, NOTE_FONTS, ensureNoteFontLoaded } from "@/lib/notePreferences";
import type { RibbonContext, RibbonTab } from "../ribbonTypes";

function Colors({ editor, fontId, onFont }: RibbonContext) {
  const [colors, setColors] = useState(getFavoriteNoteColors);
  const chain = () => editor.chain().focus();
  const family = editor.getAttributes("textStyle").fontFamily;
  const fonts = NOTE_FONTS.map(font => ({ value: font.id, label: font.label }));
  return <>
    <RibbonSelect label="Tipografía de la nota" options={fonts} value={fontId} onChange={onFont} />
    <RibbonSelect label="Fuente de la selección" options={[{ value: "", label: "Selección" }, ...fonts.slice(1)]}
      value={NOTE_FONTS.find(font => font.family === family)?.id || ""}
      onChange={id => {
        ensureNoteFontLoaded(id);
        const selected = NOTE_FONTS.find(font => font.id === id);
        if (selected) chain().setFontFamily(selected.family).run();
        else chain().unsetFontFamily().run();
      }}/>
    <RibbonDivider/>
    <RibbonButton title="Color automático" onClick={() => chain().unsetColor().run()}>Auto</RibbonButton>
    {colors.map(color => <RibbonSwatch key={color} color={color} label={`Aplicar color ${color}`}
      onAction={() => chain().setColor(color).run()}/>)}
    <input type="color" aria-label="Color personalizado" className="h-6 w-6 cursor-pointer"
      onChange={e => {
        const color = e.target.value.toUpperCase();
        const next = [color, ...colors.filter(c => c.toUpperCase() !== color)].slice(0, 16);
        setColors(next);
        saveFavoriteNoteColors(next);
        chain().setColor(color).run();
      }}/>
    <RibbonDivider/>
    <span className="mx-1 text-xs">Resaltar</span>
    {["#fde68a", "#ffcaca", "#bccfff", "#a7f3d0", "#e9d5ff"].map(color =>
      <RibbonSwatch key={color} color={color} label={`Resaltar en ${color}`} onAction={() => chain().setBackgroundColor(color).run()}/>)}
    <RibbonButton title="Quitar resaltado" onClick={() => chain().unsetBackgroundColor().run()}>Quitar</RibbonButton>
  </>;
}

export const colorsTab: RibbonTab = {
  id: "colors", label: "Fuente y color", icon: "highlighter", contextual: false,
  matches: () => true, render: props => <Colors {...props}/>,
};
