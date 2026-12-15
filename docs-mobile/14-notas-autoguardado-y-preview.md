# 14 — Notas: auto-guardado y preview en libretas

Mejoras en la app Android (junio 2026) para que el usuario no pierda apuntes al salir del editor y vea texto legible en la lista de notas de cada cuaderno.

---

## Auto-guardado al salir

### Editor de cuaderno (`app/note/[noteId].tsx`)

El editor guarda automáticamente al dejar de escribir durante tres segundos. También solicita un guardado después de doce segundos de escritura continua con cambios pendientes, al pasar la app a segundo plano y antes de navegar atrás. **Guardar** conserva el editor abierto.

| Situación | Qué ocurre |
|-----------|------------|
| Nota existente con cambios | Se actualiza con `repoUpdateNotebookNote`. Si solo cambió el título, se conserva el cuerpo original. |
| Nota nueva con título o contenido | Se crea con `repoCreateNotebookNote`. Sin título, se toma la primera línea de hasta 80 caracteres o se usa un nombre genérico. Una imagen o una tabla también cuentan como contenido. |
| Nota nueva vacía | Se sale sin crear una fila vacía. |
| Error de guardado o falta de respuesta al salir | El editor permanece abierto y permite reintentar. |
| Sin conexión | Se usa la cola local de `lib/repo.ts`. La sincronización se reanuda con conexión. |

`hooks/useNotePersistence.ts` usa `usePreventRemove` de Expo Router para detener la salida hasta recibir el HTML vigente. El WebView recibe `getHtml` con un identificador de petición y responde con el mismo identificador. Se descartan respuestas tardías tras seis segundos. Se solicita la captura aunque el aviso periódico `onChange` todavía no haya llegado. La vista previa, la salida como texto y la exportación PDF también leen el documento en ese momento.

`lib/noteWriter.ts` serializa las escrituras. Si la primera creación está en curso, la siguiente usa el identificador devuelto al terminar. La referencia a la última versión guardada avanza cuando concluye la escritura. El segundo plano depende del tiempo que conceda el sistema operativo y no garantiza recuperar una pulsación si se fuerza el cierre del proceso.

### Notas de versículo (`components/BibleReader.tsx`)

En el modal de nota del lector bíblico:

- Al pulsar **Cerrar** o usar el gesto atrás (`onRequestClose`), si el texto cambió respecto al valor inicial, se guarda con `repoSaveVerseNote`.
- Si falla el guardado, el modal **no se cierra**.

---

## Preview en la lista de libretas

### Problema

Las notas del editor enriquecido se almacenan en **HTML** (`<p>`, `<span>`, etc.). En la lista de un cuaderno (`app/notebook/[id].tsx`) el resumen usaba `stripNotePreview()`, pensado solo para **markdown**, y mostraba etiquetas HTML crudas.

### Solución

En `lib/notebookCovers.ts`, `stripNotePreview()` ahora:

1. Detecta si el contenido parece HTML.
2. Convierte a texto plano (`htmlToPlainText`): quita etiquetas, decodifica entidades (`&nbsp;`, `&amp;`, …) y normaliza espacios.
3. Mantiene compatibilidad con notas antiguas en markdown.
4. Recorta a ~100 caracteres con `…`.

La **vista previa completa** usa un WebView de lectura con desplazamiento interno. Consulta también la [guía de tareas y documentos](./43-notas-tareas-y-word.md).

---

## Archivos tocados

| Archivo | Cambio |
|---------|--------|
| `mobile/app/note/[noteId].tsx` | Autoguardado con `useNotePersistence` |
| `mobile/components/BibleReader.tsx` | Auto-guardado al cerrar modal de nota de versículo |
| `mobile/lib/notebookCovers.ts` | `stripNotePreview()` soporta HTML |

---

## Cómo probar

```bash
cd mobile
npm run android
```

1. **Libreta:** abre una nota, escribe texto, sal con atrás sin pulsar Guardar. Vuelve a abrirla: el contenido debe persistir.
2. **Lista:** en el cuaderno, el resumen bajo el título debe mostrar texto legible, no `<p>…</p>`.
3. **Versículo:** en el lector, abre nota de un versículo, edita y cierra con **Cerrar**; recarga el capítulo y comprueba la nota.
