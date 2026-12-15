import { useEffect } from "react";
import type { Editor } from "@tiptap/react";

/** El desplazamiento temporal queda fuera del HTML e ingresa al historial
 * como una sola operación cuando se suelta la imagen. */
export function useBackgroundDrag(editor: Editor | null, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !editor) return;
    const root = editor.view.dom;
    root.dataset.backgroundSelection = "true";
    let cancel = () => {};
    function start(e: PointerEvent) {
      const image = (e.target as Element).closest<HTMLElement>(".note-image-block.is-background");
      if (!image || e.button !== 0 || !editor) return;
      e.preventDefault();
      e.stopPropagation();
      cancel();
      const pos = editor.view.posAtDOM(image, 0);
      const node = editor.state.doc.nodeAt(pos);
      if (node?.type.name !== "imageBlock") return;
      editor.commands.setNodeSelection(pos);
      const x = image.offsetLeft, y = image.offsetTop;
      let left = x, top = y;
      image.setPointerCapture(e.pointerId);
      const move = (event: PointerEvent) => {
        left = Math.max(0, Math.min(root.clientWidth - image.offsetWidth, x + event.clientX - e.clientX));
        top = Math.max(0, Math.min(root.scrollHeight - image.offsetHeight, y + event.clientY - e.clientY));
        image.style.transform = `translate(${left - x}px,${top - y}px)`;
      };
      const finish = () => {
        cancel();
        if (!editor.isDestroyed && editor.state.doc.nodeAt(pos) === node) {
          editor.commands.updateAttributes("imageBlock", { left: left + "px", top: top + "px" });
        }
      };
      cancel = () => {
        image.style.removeProperty("transform");
        image.removeEventListener("pointermove", move);
        image.removeEventListener("pointerup", finish);
        image.removeEventListener("pointercancel", finish);
      };
      image.addEventListener("pointermove", move);
      image.addEventListener("pointerup", finish);
      image.addEventListener("pointercancel", finish);
    }
    root.addEventListener("pointerdown", start, true);
    return () => {
      cancel();
      delete root.dataset.backgroundSelection;
      root.removeEventListener("pointerdown", start, true);
    };
  }, [editor, enabled]);
}
