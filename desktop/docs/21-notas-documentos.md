# 21 — Mis notas y edición de documentos

Actualizado el 15 de diciembre de 2026. El editor predeterminado de escritorio usa Tiptap y mantiene el HTML en `NotebookNote.content`. Al abrir una nota, la aplicación espera a que llegue el contenido. Si falla la carga ofrece reintentar y conserva el original.

## Escribir, organizar y buscar

- En **Mis notas → Libretas**, elige el destino en **Guardar en**. **Nueva nota** abre el documento en blanco y sitúa el cursor en el cuerpo. Si todavía no hay libretas, la primera creación también crea **Notas rápidas**. Una nota en blanco y sin título se descarta al salir. Al escribir sin título se usan hasta 80 caracteres de la primera línea como nombre.
- Cada plantilla crea una nota independiente. **Lista de tareas** organiza el día y la semana. **Reunión** incluye una tabla de acuerdos, responsables y fechas. También hay **Apuntes de clase**, **Estudio bíblico** y **Diario personal**.
- La lista se puede limitar a una libreta, ordenar por fecha o título y filtrar por tareas abiertas. La búsqueda incluye nombre de libreta, título, etiquetas y texto completo. Acepta palabras sin tilde y presenta el fragmento cercano al resultado. Al volver del editor se conserva la búsqueda. Si falta alguna libreta, la pantalla permite reintentar.
- **Inicio** contiene estilos de párrafo, tamaño, listas anidadas, listas de tareas, cita, resaltador, alineación e interlineado. En **Fuente y color** hay colores favoritos, varios resaltadores y dos selectores de letra. La fuente de la nota es una preferencia local. La de la selección queda en el contenido.
- **Insertar** permite añadir tablas, imágenes, fondos, enlaces, separadores, versículos y definiciones Strong. **Mover fondos** habilita el arrastre. La cinta abre herramientas contextuales para tablas, imágenes y referencias. El índice de la cabecera lleva a cualquier encabezado.
- **Ctrl/Cmd + F** o **Ctrl/Cmd + H** abre la búsqueda de texto editable. **Enter** avanza y **Mayús + Enter** retrocede. La comparación es literal, conserva acentos y permite distinguir mayúsculas. No cruza párrafos, saltos ni celdas. Omite referencias y definiciones completas. **Reemplazar** y **Todo** heredan el formato del primer carácter. **Ctrl/Cmd + Z** revierte la última operación completa.
- **Ctrl/Cmd + K** dentro del cuerpo abre el formulario de enlace. **Vista previa** conserva la selección y el historial. **Modo concentración** oculta la navegación y la cinta. **Esc** cierra el panel activo o sale del modo. El pie cuenta palabras, caracteres, minutos de lectura y tareas completadas.

## Guardado y archivos

**Guardar** y **Ctrl/Cmd + S** guardan sin cerrar el editor. El autoguardado se inicia tras 1.5 segundos de inactividad y al salir. **Volver** espera la confirmación, incluidas las ediciones realizadas durante el envío. Sin red, la aplicación instalada usa SQLite. Una confirmación anterior de sincronización deja en cola los cambios posteriores.

El borrador temporal se guarda sin cifrar en el almacenamiento local de la aplicación, separado por cuenta y sesión de edición. Desaparece al confirmar la escritura en SQLite o en el servidor. Si se interrumpe, **Recuperar copia** guarda otra nota. **Descartar** elimina solo el borrador tras pedir confirmación. Si se agota la cuota, permanece un aviso hasta guardar. Borrar los datos de la aplicación elimina estas copias. Los clientes que editan simultáneamente la misma nota todavía pueden reemplazar cambios de otro equipo.

**Importar Word** acepta DOCX y siempre abre una nota nueva. Revisa los avisos de conversión antes de continuar. El menú **Más acciones** ofrece exportar DOCX, imprimir en PDF, compartir y eliminar. Se usa el conversor compartido de `../lib/note-files`. No conserva toda la maquetación de Word. Guardar el DOCX original permite consultar los elementos que no se pudieron convertir.

## Código y pruebas

- `src/pages/NotesPage.tsx`, `src/pages/notes/NotebookListView.tsx` y `NotebookDetailView.tsx` coordinan destino, filtros y resultados. `src/lib/noteWorkspace.ts` prepara el índice con las plantillas y utilidades de `../lib/note-workspace.ts`.
- `src/components/notes/tiptap/` monta el documento y la cinta. `src/lib/tiptap/navigation.ts` encuentra encabezados y rangos. Las marcas de búsqueda son decoraciones temporales. `src/lib/tiptap/nodes/` conserva las referencias y sus atributos de datos.
- `src/components/notes/editor-shell/useNoteSession.ts`, `src/lib/noteRecovery.ts`, `src/lib/repo.ts` y `src/lib/offline/notesStore.ts` gestionan la cola y recuperación. `src/lib/noteFiles.ts` integra impresión, imágenes y descarga.

Ejecutar `npm ci` en la raíz y en `desktop`. Dentro de `desktop`, ejecutar `npm run check` y `npm run build`. Las pruebas de editor verifican HTML, metadatos, plantillas, búsqueda y deshacer. Las de estudio comprueban en SQLite que un acuse atrasado conserva cambios pendientes.

En una cuenta de prueba, crear una reunión, completar una tarea, usar el índice, reemplazar y deshacer. Exportar a DOCX y volver a importar en otra nota. Confirmar que la tabla sigue editable. Interrumpir el guardado, volver a la lista y recuperar una copia. Verificar también descarga, impresión y arrastre en la aplicación instalada de cada plataforma. La prueba de interfaz en Chromium con API simulada no sustituye esas pruebas nativas.
