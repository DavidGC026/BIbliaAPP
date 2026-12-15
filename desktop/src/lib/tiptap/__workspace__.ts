import assert from "node:assert/strict";
import { Editor } from "@tiptap/core";
import { buildNoteExtensions } from "./extensions";
import { matches, outline, replaceRanges } from "./navigation";
import { filterNotes, indexNote, noteTemplates } from "../noteWorkspace";
import { htmlToPlain, plainToHtml } from "../notebookCovers";

export async function testWorkspace() {
  const editor = new Editor({
    extensions: buildNoteExtensions(),
    content: '<h2>Clase</h2><p><strong>Pa</strong>labra y PALABRA A+B</p>' +
      '<blockquote class="biblia-verse-quote" data-ref="Juan">Palabra</blockquote>' +
      '<aside class="biblia-dict-entry" data-strong="H0430">Palabra</aside>' +
      '<table><tbody><tr><td><p>Palabra</p></td><td><p>extra</p></td></tr></tbody></table><p>Pa<br>labra</p>',
  });
  const doc = editor.state.doc;
  const ranges = matches(doc, "Palabra");
  assert.equal(ranges.length, 3);
  assert.equal(matches(doc, "A+B").length, 1);
  assert.equal(matches(doc, "Palabra", true).length, 2);
  assert.equal(matches(doc, "Palabraextra").length, 0);
  assert.equal(matches(doc, "").length, 0);
  assert.equal(outline(doc)[0].position, 1);
  replaceRanges(editor, ranges, "<idea>");
  const out = editor.getHTML();
  assert.match(out, /<strong>&lt;idea&gt;<\/strong>/);
  assert.match(out, /data-ref="Juan"[^>]*>Palabra/);
  assert.match(out, /data-strong="H0430"[^>]*>Palabra/);
  assert.equal((out.match(/&lt;idea&gt;/g) ?? []).length, 3);
  assert.equal(editor.commands.undo(), true);
  assert.ok(doc.eq(editor.state.doc));
  console.log("  OK    Índice, coincidencias literales entre formatos, bloques protegidos y deshacer en un paso");

  for (const template of noteTemplates) {
    editor.commands.setContent(template.html);
    const saved = editor.getHTML();
    assert.equal(matches(editor.state.doc, "taskList").length, 0);
    assert.match(saved, /data-type="taskList"/);
    assert.equal(htmlToPlain(saved).replace(/\s+/g, " "), htmlToPlain(template.html).replace(/\s+/g, " "));
    assert.ok(outline(editor.state.doc).length >= 2);
    console.log("  OK    Plantilla " + template.title);
  }
  editor.destroy();

  const header = { id: 1, notebookId: 1, notebookName: "Oración", title: "Clase", createdAt: "", updatedAt: "" };
  const original = "<p>" + "Idea ".repeat(200) + "atención</p>";
  const indexed = [
    indexNote({ ...header, content: original, tags: '["reunión"]' }),
    indexNote({ ...header, id: 2, content: noteTemplates[0].html }),
  ];
  function search(query: string, pending = false) {
    return filterNotes(indexed, { query, pending, order: "date" });
  }
  assert.match(search("atencion")[0].preview, /atención/);
  assert.equal(search("REUNION").length, 1);
  assert.equal(search("oracion").length, 2);
  assert.equal(search("", true)[0].id, 2);
  assert.equal(search("").length, 2);
  assert.equal(htmlToPlain(plainToHtml("Tema\nApuntes")), "Tema\nApuntes");
  console.log("  OK    Búsqueda más allá de 500 caracteres, tildes, etiquetas, filtros y saltos de línea");
}
