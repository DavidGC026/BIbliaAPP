/** Las referencias pueden proceder del lector de otra plataforma. */
export function referenceData(element: HTMLElement) {
  return Object.fromEntries(Array.from(element.attributes)
    .filter(attr => attr.name.startsWith("data-") && attr.name !== "data-block-action")
    .map(attr => [attr.name, attr.value]));
}

export function safeLink(value: string) {
  if (!/^(https?:\/\/|mailto:|tel:)/i.test(value) || /[\x00-\x20]/.test(value)) return false;
  try {
    const link = new URL(value);
    return !link.username && !link.password && Boolean(link.host || link.pathname);
  } catch { return false; }
}

/** Los átomos omiten el esquema interno de ProseMirror. Limitar sus hijos a
 * formato de texto y metadatos de referencias, incluso al pegar desde fuera. */
export function rawElement(tag: string, attrs: Record<string, string>, html: string): HTMLElement {
  const dom = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (name === "class" || /^data-[a-z\d_.:-]+$/i.test(name)) dom.setAttribute(name, value);
  }
  const template = document.createElement("template");
  template.innerHTML = html;
  const content = template.content;
  content.querySelectorAll("script, style, iframe, object, svg, math, template, .biblia-block-handle, [data-block-action]")
    .forEach(item => item.remove());
  for (const node of content.querySelectorAll("*")) {
    if (!/^(A|STRONG|EM|B|I|U|S|SUP|SUB|SMALL|SPAN|DIV|P|BR|UL|OL|LI|MARK|CODE|H[1-6])$/.test(node.tagName)) {
      node.replaceWith(...node.childNodes);
      continue;
    }
    for (const { name, value } of Array.from(node.attributes)) {
      if (/^(class|dir|lang|title|data-[a-z\d_.:-]+)$/i.test(name)) continue;
      if (name === "href" && node.tagName === "A" && safeLink(value)) continue;
      node.removeAttribute(name);
    }
    if (node.tagName === "A") {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  }
  dom.append(content);
  return dom;
}
