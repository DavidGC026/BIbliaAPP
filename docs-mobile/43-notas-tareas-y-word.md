# 43 — Escribir, buscar y compartir notas desde el teléfono

Actualización del 15 de diciembre de 2026 para el cliente Expo.

## Empezar una nota

En **Notas → Recientes**, toca **Nota rápida** para escribir de inmediato. Si ya tienes una libreta llamada «Notas rápidas», se usa como destino preferido. En su ausencia se usa la primera libreta disponible o se crea una si todavía no tienes ninguna. Desde una libreta concreta, **Nota rápida** guarda ahí.

En **Plantillas** puedes cambiar la libreta de destino antes de elegir un formato. La elección se conserva en ese panel hasta que salgas. Cada opción abre una nota nueva con título editable.

| Plantilla | Contenido inicial |
| --- | --- |
| Lista de tareas | Casillas separadas entre hoy y esta semana |
| Reunión | Fecha, participantes, objetivo, agenda, tabla de acuerdos y seguimiento |
| Apuntes de clase | Tema, ideas, ejemplos, preguntas y repaso |
| Estudio bíblico | Pasaje, contexto, observaciones, interpretación, aplicación y oración |
| Diario personal | Recuerdos, gratitud, aprendizajes y planes para mañana |

## Encontrar una nota

**Recientes** ordena por última edición. Busca dentro de todas las libretas por título, nombre de libreta, etiqueta o texto. Por ejemplo, «reunion» encuentra «Reunión». La tarjeta muestra un fragmento cercano al término. **Fijadas** y **Pendientes** aplican la misma búsqueda a notas con chincheta o con casillas por completar. La barra junto al contador indica la proporción de tareas terminadas.

En **Libretas** se buscan solo nombres. Dentro de cada libreta siguen disponibles las acciones de fijar, mover, compartir y borrar. Al volver del editor se actualizan la lista y los contadores.

## Escribir y revisar

- En **Inicio**, el botón de casilla convierte una lista o el párrafo actual en tareas. Toca cada casilla para alternar su estado. En un teclado físico, Intro crea otra tarea y Tab o Mayús+Tab cambian su nivel. La vista previa solo permite consultar el estado.
- Para cambiar resaltador o interlineado, selecciona el texto o aplica el estilo antes de escribir. Desliza la cinta lateralmente para ver los colores, H1 a H3, tipografía, tamaños de 10 a 48 px, interlineado, listas, alineación y borrado de formato.
- En **Insertar**, puedes incluir enlaces, la fecha, un separador y documentos de Word. También están los versículos, definiciones, tablas, imágenes y fondos.
- En **Revisar → Índice**, toca el encabezado de una sección para llegar a ella. Usa **Concentración** para ocultar la cinta y **Mostrar herramientas** para recuperarla. Estas funciones también están en el menú superior.
- En **Revisar → Buscar**, las flechas recorren el texto editable sin distinguir mayúsculas ni tildes. **Reemplazar** cambia la coincidencia actual. **Todo** cambia todas y permite deshacer la operación de una sola vez. Una sustitución vacía elimina las coincidencias. La búsqueda interna respeta los saltos de párrafo y deja intactos los bloques de versículo y diccionario. Para encontrar una cita dentro de las notas usa la búsqueda en **Recientes**.
- Con teclado físico, Ctrl o Cmd más F abre la búsqueda y Ctrl o Cmd más S guarda. **Guardar** mantiene abierta la nota. La [guía de guardado](./14-notas-autoguardado-y-preview.md) describe la salida y la cola local.

## Intercambiar documentos

**Insertar → Word** abre el selector del sistema. El cuerpo del archivo se añade al final de la nota y se puede deshacer. Para importar por separado, empieza con **Nota rápida** en blanco. Se toma el nombre del archivo si falta el título. Este flujo lee un archivo elegido localmente. El resultado pasa al guardado y la sincronización normales de la nota.

**Menú ⋮ → Exportar a Word (.docx)** genera un documento editable en el WebView. Se comparte con la hoja nativa usando un archivo temporal en la caché de la app. También puedes elegir **Exportar como PDF** o **Compartir como texto**. El texto incluye saltos de línea y casillas marcadas o vacías.

El intercambio admite los formatos de texto comunes, títulos, enlaces, tablas, listas y estados de las tareas. Las casillas se representan en Word como símbolos. No se garantiza conservar la maquetación por página, comentarios, control de cambios ni campos avanzados de Word. Los archivos de entrada deben ser .docx de hasta 12 MiB sin macros ni contraseña. Se limitan las imágenes importadas a 1 MiB acumulado y el contenido generado a 4 MiB. El archivo exportado puede incluir imágenes PNG o JPEG incrustadas. El WebView móvil carece de la sesión del navegador web para las imágenes enlazadas. Si alguna no se incorpora, se conserva su descripción y se avisa antes de compartir. Se mantiene la nota original.

## Implementación

| Módulo relativo a `mobile/` | Responsabilidad |
| --- | --- |
| `components/notes/NotebooksPanel.tsx`, `NoteCreation.tsx` y `NotePreviewRow.tsx` | Acceso a las notas, elección de libreta y plantilla, resultados y progreso |
| `lib/repo.ts` y `lib/noteLibrary.ts` | Lectura local inicial, una actualización remota del conjunto, índice de texto sin retener el HTML de todas las notas en la pantalla |
| `lib/note-workspace.ts` y `lib/note-files/` | Copias de las plantillas y del intercambio DOCX compartidos con la web |
| `lib/tiptap/editor/documentTools.ts`, `documentSearch.ts` y `wordFiles.ts` | Controles del WebView, transacciones, coincidencia temporal y selección de archivo |
| `lib/editor/` y `components/NoteContent.tsx` | Estilos del documento y la cinta, vista previa desplazable y casillas |
| `hooks/useNotePersistence.ts` y `lib/noteWriter.ts` | Lectura actual del documento, bloqueo al salir y escrituras en serie |
| `lib/noteExport.ts` | PDF, caché y menú nativo para compartir documentos |

La API y el formato de almacenamiento de `NotebookNote.content` siguen siendo los mismos. Las tareas usan `TaskList` y `TaskItem` con anidación, `data-type` y `data-checked`. El resaltador y el interlineado se almacenan en el estilo de `span`. Las decoraciones de búsqueda y botones de la interfaz quedan fuera del HTML. Al volver a editar un bloque de versículo o diccionario se conservan sus atributos de datos.

## Comprobaciones

En la copia conjunta, tras cambiar las fuentes compartidas se actualizan los archivos móviles con `node scripts/sync_notes.cjs`. Se versionan estas copias y el bundle para permitir el trabajo en el repositorio móvil independiente. Desde `mobile/` se verifica con los siguientes comandos.

```sh
npm run build:editor
npm run check
npx tsc --noEmit
```

`scripts/test_note_workspace.cjs` ejecuta en jsdom el HTML y el código empaquetado que recibe el WebView. Comprueba las cinco plantillas, casillas, deshacer, buscar y reemplazar sobre texto con formato, tildes combinadas, bloques protegidos, enlaces, filtros, escrituras sucesivas, reintentos y recorrido de ida y vuelta de Word. Otra prueba usa 400 párrafos con 20 000 palabras, una referencia y una imagen externa omitida. Comprueba la edición de la última línea y la conservación del cuerpo y del texto alternativo en el archivo generado.

Para la comprobación en un dispositivo, usa una libreta de prueba. Crea una nota sin título, escribe y vuelve atrás en seguida. Confirma que al abrirla se conservó la última pulsación. Repite mientras aparece «Guardando». Sin conexión, marca y desmarca tareas, cambia de aplicación y vuelve. Abre la vista previa de un informe largo y recorre el final. Prueba el selector nativo de .docx y abre el documento compartido con un procesador de texto. El banco de jsdom no cubre permisos, hojas nativas, teclado virtual ni rendimiento de un teléfono físico.
