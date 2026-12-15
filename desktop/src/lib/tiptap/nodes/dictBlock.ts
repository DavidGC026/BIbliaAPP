import { Node } from "@tiptap/core";
import { rawElement, referenceData } from "../rawElement";

/** Entrada de diccionario Strong. Atomica, igual que el versiculo. */
export const DictBlock = Node.create({
  name: "dictBlock",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      html: { default: "" },
      metadata: { default: null, rendered: false },
      strong: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: "aside.biblia-dict-entry",
        getAttrs: (element) => ({
          html: element.innerHTML,
          metadata: referenceData(element),
          strong: (element as HTMLElement).getAttribute("data-strong"),
        }),
      },
    ];
  },

  renderHTML({ node }) {
    const attrs: Record<string, string> = { ...node.attrs.metadata, class: "biblia-dict-entry" };
    if (node.attrs.strong) attrs["data-strong"] = String(node.attrs.strong);
    return rawElement("aside", attrs, String(node.attrs.html ?? ""));
  },
});
