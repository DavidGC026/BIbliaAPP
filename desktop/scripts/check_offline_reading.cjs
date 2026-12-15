const assert = require('node:assert/strict');

// Extiende los casos de estudio: consultar y editar usando los repositorios de PC,
// volver a cargarlos y comprobar los datos guardados sin acceso al servidor.
module.exports = async function checkOfflineReading(study, reload) {
  study.setIsOnline(false);
  const { offlineRepo: repo, db, bibles } = study;
  await repo.prepareOfflineForUser(901);
  await bibles.cacheBibleCatalog([149, 127].map(bibleId => ({
    bibleId, abbr: 'B' + bibleId, name: 'Biblia ' + bibleId, canDownload: true,
  })));
  for (const bibleId of [149, 127]) {
    await bibles.cacheBooks(bibleId, [{ bookId: 43, bookName: 'Juan', chapters: 1 }]);
    await bibles.cacheChapterVerses(bibleId, 43, 1, [{ id: bibleId, bookId: 43, bookName: 'Juan', chapter: 1, verse: 1, text: `Palabra en B${bibleId}` }]);
    await db.run('UPDATE bibles SET downloaded = 1 WHERE bible_id = ?', [bibleId]);
  }
  assert.equal((await repo.repoListBibles()).bibles.length, 2);
  for (const bibleId of [149, 127]) {
    assert.equal((await repo.repoListBooks(bibleId)).books[0].bookName, 'Juan');
    assert.equal((await repo.repoGetVerses(bibleId, 43, 1)).verses[0].text, `Palabra en B${bibleId}`);
    assert.equal((await repo.repoSearchVerses(bibleId, 'Palabra')).verses.length, 1);
  }
  await assert.rejects(repo.repoGetVerses(103, 43, 1));
  const notebook = await repo.repoCreateNotebook('Lectura sin red');
  const note = await repo.repoCreateNotebookNote(notebook.id, 'Mi reflexión', '<p>Guardada sin Internet.</p>');
  await repo.repoSaveVerseNote(43, 1, 1, 'Nota del versículo sin red');
  await repo.repoSetHighlights(43, 1, [1], 'yellow', 149);
  await repo.repoAddFavorite(149, 43, 1, 1, 'Palabra en B149');
  await db.run("INSERT INTO dictionary_entries (dict, code, lemma, transliteration, definition) VALUES ('strong', 'G3056', 'λόγος', 'logos', 'Palabra')");
  await db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('dict_downloaded_strong', ?)", [JSON.stringify({ downloadedAt: new Date().toISOString(), total: 1 })]);
  await db.run('INSERT INTO cross_references (vid_origen, vid_destino, votos) VALUES (?, ?, ?)', [19023001, 43001001, 7]);
  await db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('crossrefs_downloaded', ?)", [JSON.stringify({ downloadedAt: new Date().toISOString(), total: 1 })]);

  const restored = reload();
  restored.setIsOnline(false);
  const offline = restored.offlineRepo;
  await offline.prepareOfflineForUser(901, true);
  assert.equal((await offline.repoGetNotebookNote(note.id)).note.content, '<p>Guardada sin Internet.</p>');
  assert.ok((await offline.repoListNotebooks()).notebooks.some(item => item.name === 'Lectura sin red'));
  assert.equal((await offline.repoGetChapterNotes(43, 1)).links[0].noteContent, 'Nota del versículo sin red');
  assert.equal((await offline.repoGetHighlights(43, 1, 149)).highlights[0].color, 'yellow');
  assert.equal((await offline.repoGetHighlights(43, 1, 127)).highlights.length, 0);
  assert.equal((await offline.repoListFavorites()).favorites.length, 1);
  assert.equal((await offline.repoGetVerses(127, 43, 1)).verses[0].text, 'Palabra en B127');
  assert.equal((await offline.repoSearchDictionary({ q: 'G3056' })).entries[0].definition, 'Palabra');
  assert.equal((await offline.repoGetCrossReferences(127, 19, 23, 1)).references[0].text, 'Palabra en B127');
  assert.deepEqual((await offline.repoGetChapterArcs()).keys, [19023, 43001]);
  assert.equal((await restored.repoGetStudyChapter('commentaries', { bibleId: 149, bookId: 19, chapter: 23 })).source, 'local');
  const { notesStore } = restored;
  const [pending] = await notesStore.getDirtyNotes();
  const edited = '<p>Después de la primera versión.</p>';
  await offline.repoUpdateNotebookNote(note.id, 'Texto actualizado', edited);
  await notesStore.markNoteSynced(pending, 334);
  assert.equal((await notesStore.getDirtyNotes()).length, 1, 'un acuse antiguo mantiene la edición nueva en la cola');
  await notesStore.upsertNoteFromServer({ ...note, id: 334, createdAt: '2026-01-01', updatedAt: '2026-01-02' });
  assert.equal((await offline.repoGetNotebookNote(334)).note.content, edited);
  assert.equal((await offline.repoSearchNotes('despues')).notes[0].id, 334);
  assert.equal((await offline.repoListRecentNotebookNotes()).notes[0].notebookName, 'Lectura sin red');
  await notesStore.markNoteSynced((await notesStore.getDirtyNotes())[0]);
  assert.equal((await notesStore.getDirtyNotes()).length, 0);
  console.log('ok notas: búsqueda entre libretas y protección frente a confirmaciones atrasadas');
  console.log('ok PC sin red: dos versiones, búsqueda, libretas, notas, subrayados, favoritos, Strong, referencias, mapa y comentarios conservados al reiniciar');
};
