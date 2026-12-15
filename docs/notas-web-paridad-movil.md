# Notas web — paridad con diseño móvil

La primera versión se publicó en junio de 2026. La descripción del editor con iframe se conserva como antecedente. El editor vigente usa [Tiptap](editor-tiptap-web.md) y el iframe sirve para la vista previa.

Consulta [Notas para el día a día](notas-documentos.md) para usar la biblioteca, las plantillas y el historial. La vista previa conserva el editor montado para poder deshacer al regresar.

## Guardado y recuperación · 15 de diciembre de 2026

**Guardar** y **Ctrl/Cmd + S** envían la edición actual. **Guardado** indica que el servidor ya tiene ese contenido. También hay un envío tras cuatro segundos sin escribir y al ir a Leer u otra sección. **Volver a la libreta** espera la confirmación y conserva abierta la nota si falla. Tras **Reintentar**, la lista muestra el título y el resumen confirmados sin recargar la página.

Si se interrumpe una edición, inicia sesión con la misma cuenta y abre **Notas → Continuar borrador** en el mismo navegador. También puedes abrir la nota desde su libreta. Revisa el texto y pulsa **Guardar** o **Descartar borrador**. Al detectar que otra sesión ya cambió la nota, el editor ofrece **Guardar copia** para conservar las dos versiones. El descarte pide confirmación y conserva la versión del servidor.

### Qué se conserva y dónde

- `lib/note-drafts.ts` escribe el título, HTML, identificadores, revisión y fecha del borrador pendiente en `localStorage`. Separa las claves por cuenta, nota y editor. El texto queda sin cifrar en el perfil local del navegador. Se elimina al confirmar la misma edición, al descartarla o al eliminar la nota. El cierre voluntario de sesión intenta sincronizar y pide confirmación antes de descartar borradores restantes.
- `lib/notebook-writer.ts` mantiene una petición por editor. Si se escribe mientras llega la respuesta, el siguiente envío usa el texto más reciente y la revisión confirmada. Al ocultar o cerrar la página se intenta guardar. Para solicitudes menores de 60 KiB se usa `keepalive`. Mientras haya cambios pendientes se solicita el aviso nativo de cierre. Su presentación y la finalización de una petición dependen del navegador.
- Si el navegador bloquea la escritura local o agota su cuota, la cabecera avisa. Hay que mantener la página abierta hasta confirmar **Guardado**. Borrar los datos del sitio o cerrar una ventana privada puede eliminar el borrador. La recuperación tras reiniciar requiere conexión para autenticar la cuenta y abrir la nota.
- `components/notes/use-notebook-editor.ts` vuelve a cargar el detalle al abrir y separa las listas de SWR por cuenta y libreta. `NotesSection` mantiene montado el panel al entrar en el editor. `app/page.tsx` recuerda la selección mediante identificadores y la descarta al cerrar sesión.
- `components/notes/editor-shell/` presenta el estado y las opciones de recuperación. El botón conserva su texto en pantallas estrechas. El editor informa del contenido con cada cambio de Tiptap, de modo que guardar desde la vista previa conserva el HTML.

### API y concurrencia

Las lecturas de libretas, notas y detalle incluyen `userId` y se sirven con `Cache-Control: private, no-store`. El detalle incluye `revision`, un SHA-256 de título y contenido. El editor envía ambos campos y `baseRevision` al hacer `PUT /api/notebooks/notes/:id`. La ruta revisa el propietario y la versión. `lib/bible.ts` comprueba título y HTML byte a byte dentro del mismo `UPDATE` para cubrir dos guardados en el mismo segundo. Si otra sesión se adelantó, devuelve 409. Si la edición solicitada ya coincide, confirma sin duplicar la escritura.

La precondición es opcional para conservar la compatibilidad de los clientes instalados. Fijar o mover sigue usando cambios parciales y el editor conserva esas propiedades. Los clientes antiguos que envían texto sin revisión siguen pudiendo reemplazarlo. El contenido sigue en HTML. La tabla adicional `bible_note_versions` guarda hasta 20 versiones de título y contenido por nota dentro de la transacción de actualización.

### Pruebas de regresión

Ejecuta `npm run check:notes`. Las pruebas de React y SWR sustituyen el documento Tiptap por un control que entrega HTML. `npm run check:editor` cubre el formato enriquecido.

1. Escribe y cambia de inmediato a **Leer**. Vuelve antes de que llegue la respuesta, escribe más y verifica que se conserva el último texto.
2. Activa la vista previa, simula un 503 al volver a la libreta y usa **Reintentar**. Comprueba el título y el resumen en la lista.
3. Interrumpe el envío y recarga o cierra la pestaña. Vuelve con la misma cuenta, revisa el borrador y guárdalo. Verifica que otra cuenta no pueda abrirlo.
4. Abre la nota en dos pestañas antes de editar. Guarda textos distintos y confirma que la segunda ofrece una copia. Prueba también con la cuota local agotada.

---

# Antecedentes · junio de 2026

---

## Resumen

La pestaña **Notas** del menú web ahora replica la estructura y el editor de la app móvil:

| Área | Antes (web) | Ahora (web, como móvil) |
|------|-------------|-------------------------|
| Navegación | Dos filas de tabs parcialmente duplicadas | Una fila: **Notas · Diario · Biblioteca · Planes · Oración** |
| Editor | Textarea plano + barra de tags/adjuntos | Editor enriquecido WYSIWYG (mismo HTML base que Android) |
| Fuentes | Botón sin modal funcional | Selector de fuente conectado al iframe, con fuentes de sistema y populares |
| Imágenes | Sin inserción desde editor | Subida a `/api/upload`, inserción pública, modo Normal/Fondo y edición visual dentro del editor |
| Color automático | `inherit` podía conservar el color explícito del padre | Marcador semántico `.note-color-auto`, resuelto con el tema vigente |
| Diccionario | Botón sin flujo completo | Modal Strong con búsqueda, exploración, paginación e inserción HTML |
| Vista previa | No existía | Toggle **Vista previa / Editar** |
| Lista de notas | Resumen con regex markdown | `stripNotePreview()` — soporta HTML y markdown, métricas y orden profesional |
| Cabecera del editor | Iconos + Publicar + tags | **Volver · Borrar · Guardar** con estado de guardado, palabras y lectura estimada |
| Diseño visual | Web con estructura distinta | Header, estantería, detalle de libreta y editor adaptados al lenguaje visual mobile |

---

## Archivos nuevos

| Archivo | Rol |
|---------|-----|
| `components/notes-section.tsx` | Pantalla unificada con encabezado y pestañas segmentadas |
| `components/ui/segment-tabs.tsx` | UI desplazable de pestañas segmentadas compartida por los hubs web |
| `components/note-rich-editor.tsx` | Editor iframe + vista previa de solo lectura |
| `lib/note-editor-html.ts` | Plantilla HTML del editor (portada desde `mobile/lib/editorHtml.ts`) |
| `lib/note-editor-blocks.ts` | Bloques de contenido del editor: versículo, diccionario y tabla (espejo de `mobile/lib/noteEditorBlocks.ts`) |
| `lib/note-editor-table.ts` | Tablas del editor: HTML, selector de filas/columnas y vista compacta (espejo de `mobile/lib/noteEditorTable.ts`) |
| `lib/note-editor-theme.ts` | Colores del editor leídos de variables CSS del tema web |
| `lib/notebook-covers.ts` | `stripNotePreview()`, tags y utilidades de libretas |

---

## Archivos modificados

| Archivo | Cambio |
|---------|--------|
| `components/notebook-sidebar.tsx` | Editor móvil, preview en lista, modo `embedded` dentro de pestañas |
| `components/note-rich-editor.tsx` | Puente iframe/web para imágenes, versículos y diccionario |
| `lib/app-section-registry/sections.client.tsx` | La sección `notebook` renderiza `NotesSection` |
| `lib/app-section-registry/nav.client.tsx` | Oculta destinos hijos agrupados, incluida `library`, sin eliminarlos del catálogo ni de permisos |
| `lib/app-section-registry/outlet.tsx` | Layout `notebook` sin padding extra (pantalla completa) |

---

## Editor enriquecido original de junio

1. `NoteRichEditor` monta un `<iframe>` con `srcDoc` generado por `getEditorHtml()`.
2. El iframe incluye la barra de formato **dentro** del HTML (negrita, tamaños, colores, listas, tablas).
3. Comunicación iframe ↔ React vía `postMessage` (mismo protocolo que el WebView de Android).
4. Botones **Fuente**, **Insertar versículo**, **Insertar del diccionario** e **imagen** envían eventos al padre; la web abre el modal correspondiente o el selector de archivos.
5. Al guardar, se solicita el HTML actual con `{ type: 'getHtml' }` antes del `PUT` a la API.
6. Al insertar bloques externos se marca la nota como modificada para que el botón Guardar y el autoguardado persistan el contenido.

### Adaptación visual mobile → web

- La pantalla **Notas** usa header en tarjeta, icono con borde y texto secundario como mobile.
- Las pestañas usan los nombres móviles: **Notas**, **Diario**, **Biblioteca** y **Planes**; **Oración** se conserva como capacidad adicional de web.
- La biblioteca de libretas usa panel de acción, métricas, búsqueda y cards en cuadrícula con portada e indicadores.
- El detalle de libreta usa cabecera compacta con portada, conteo de notas/palabras, acciones y búsqueda.
- El editor agrupa título, estado de guardado, palabras, minutos y vista previa dentro de una cabecera de documento.

### Selector de fuente

- El botón **Tt** abre un modal web equivalente al selector móvil.
- Incluye fuentes de sistema y las populares que usa mobile.
- Si hay texto seleccionado, aplica la fuente solo a esa selección.
- Si no hay selección, aplica la fuente al contenido completo y la deja persistida dentro del HTML guardado.

### Inserción y edición de imágenes

- El botón etiquetado **Insertar imagen** y el icono 🖼️ de la toolbar abren el selector nativo de archivos desde React.
- La imagen se sube a `/api/upload` con `purpose=other`.
- Si el backend devuelve `filename`, la web inserta una URL absoluta `/uploads/{filename}` para que la imagen sobreviva al salir y volver a abrir la nota.
- `/uploads/[filename]` es una ruta dinámica de Next (`app/uploads/[filename]/route.ts`): lee el archivo en cada petición. Esto es necesario porque el servidor de producción solo indexa como estáticos los archivos presentes durante `next build`; las imágenes agregadas después del arranque devolvían 404 aunque existieran en disco.
- Cada imagen es un bloque atómico (`contenteditable="false"`, `draggable="false"`), incluso al cargar notas antiguas, para evitar que el cursor rompa el HTML o active una edición accidental.
- El panel permite redimensionar, alinear, subir/bajar con animación y borrar.
- El slider conserva su evento nativo de `mousedown`: el panel evita el foco del editor en el resto de controles, pero no aplica `preventDefault()` sobre `input[type="range"]`, porque eso bloqueaba el arrastre con mouse en escritorio.
- El selector **Normal / Fondo** convierte una imagen en fondo absoluto detrás del texto. El botón **Fondos 🖼️** activa temporalmente su selección y permite arrastrarla con mouse, touch o lápiz; el hit-test geométrico sigue encontrándola aunque haya texto encima.
- Las posiciones, tamaños, modos y alineaciones se notifican al host sin debounce, por lo que se conservan al guardar y son compatibles con las notas creadas en mobile.

### Diccionario Strong

Flujo equivalente a `mobile/components/InsertDictionaryModal.tsx`:

1. Buscar por código Strong, lema, transliteración o significado.
2. Filtrar por todos, griego o hebreo.
3. Explorar entradas con paginación.
4. Insertar el bloque `.biblia-dict-entry`, ya estilizado por `lib/note-editor-html.ts`.

### Vista previa

- El botón **👁️ Vista Previa** muestra el contenido renderizado con `NoteContent` (iframe en modo solo lectura).
- **✏️ Modo Edición** vuelve al editor enriquecido.

### Color automático según el tema

El swatch **A** no guarda negro o blanco como valor fijo. Al aplicarlo:

1. `clearColor()` envuelve la selección o el punto de escritura en `<span class="note-color-auto">`.
2. Se eliminan `style.color` y atributos `<font color>` que estén dentro del tramo seleccionado.
3. `#editor .note-color-auto` resuelve el texto con el token `colors.text` del tema actual y usa `!important` para superar un color explícito heredado de un ancestro.
4. Al abrir nuevamente la nota, el iframe se genera con los tokens del tema vigente; por eso el mismo HTML aparece oscuro en tema claro y claro en tema oscuro.

No se usa `color: inherit`: si la selección estaba dentro de un `span` rojo, heredar significaba conservar precisamente ese rojo. La clase semántica evita ese caso y mantiene el contenido adaptable.

Implementación: `lib/note-editor-html.ts`. Paridad móvil: `mobile/lib/editorHtml.ts`.

---

## Pestañas de la sección Notas

Equivalente a `mobile/app/(tabs)/notes.tsx`:

```text
Notas
├── Notas       → NotebookSidebar (embedded)
├── Diario      → Devotionals
├── Biblioteca  → PersonalLibrary
├── Planes      → ReadingPlans
└── Oración     → PrayerRequests
```

Antes, `NotesHub` añadía una fila `Notas / Devocional / Oración` encima de la fila interna `Notas / Diario / Biblioteca`. Ahora `NotesSection` es el único dueño de la navegación y filtra cada destino mediante `allowedSections`.

Las secciones hijas siguen registradas en `APP_SECTION_CATALOG` para permisos, compatibilidad y enlaces existentes, pero no se duplican en el menú principal. Al seleccionar una lectura desde **Planes**, `handleSelectVerse` cambia a la sección **Leer** y posiciona el lector en el pasaje.

---

## Mismo backend, mismo formato

Móvil y web **no usan sistemas distintos**. Ambos guardan en MySQL vía la misma API:

| Tipo | Tabla | API |
|------|-------|-----|
| Notas de libreta | `bible_notebook_notes` | `/api/notebooks/...` |
| Notas de versículo | `bible_note_links` | `/api/links`, `/api/notes/[id]` |

El contenido de libretas en móvil se guarda como **HTML** (editor WebView). La web ahora:

1. **Lee HTML tal cual** — `normalizeNoteContentForEditor()` no reescribe HTML existente.
2. **Guarda HTML** — el editor enriquecido envía el mismo formato que Android.
3. **Título opcional** — si falta título, se usa `"Sin título"` (igual que móvil).

Utilidad compartida: `lib/note-content.ts`.

### Sincronización móvil

La app Android guarda primero en SQLite local y sube al servidor con `syncAll()` cuando hay conexión. Para ver en web una nota creada en móvil:

- Debes usar **la misma cuenta**.
- La app debe tener **conexión** (o sincronizar al volver online).
- En web, recarga la libreta (vuelve a entrar o refresca).

---

## Preview en la lista de libretas

Las notas guardadas desde el editor enriquecido usan **HTML**. En la lista del cuaderno, `stripNotePreview()`:

1. Detecta si el contenido parece HTML.
2. Convierte a texto plano (quita etiquetas, decodifica entidades).
3. Mantiene compatibilidad con notas antiguas en markdown.
4. Recorta a ~100 caracteres.

Misma lógica que `mobile/lib/notebookCovers.ts`.

---

## Despliegue

Tras cambios en estos archivos, reinicia el contenedor de la app:

```bash
docker restart biblia2-app
docker logs -f biblia2-app   # esperar "Ready"
curl -s http://127.0.0.1:3003/api/health
```

Recarga el navegador con **Ctrl+Shift+R** en https://biblia2.dvguzman.com → menú **Notas**.

---

## Cómo probar

1. Inicia sesión y abre **Notas** en el menú.
2. Comprueba la fila única: Notas, Diario, Biblioteca, Planes y Oración (según permisos).
3. Abre una libreta → crea o edita una nota.
4. Usa formato (negrita, color, listas), cambia fuente y usa **Insertar versículo**.
5. Inserta una imagen desde el botón etiquetado, redimensiónala y alinéala; prueba Subir/Bajar y verifica su animación.
6. Cámbiala a **Fondo**, cierra el panel, activa **Fondos 🖼️** y arrástrala aun cuando tenga texto encima.
7. Guarda, sal y vuelve a abrir la nota; verifica tamaño, alineación, modo y posición.
   Comprueba también que `GET /uploads/{filename}` responde 200 después de reiniciar el contenedor.
8. Inserta una entrada del diccionario y confirma que la toolbar ya no muestra **Insertar referencias**.
9. Activa **Vista previa** y verifica que el contenido se ve bien.
10. Guarda y vuelve a la lista: el resumen debe ser texto legible, no HTML crudo.
11. Aplica un color a un texto, selecciónalo y pulsa **A**; debe recuperar el color normal del tema y adaptarse al alternar claro/oscuro.

---

## Notas técnicas

- El lector bíblico (`components/bible-reader`) sigue usando `NotebookSidebar` directamente en el panel lateral, sin pestañas.
- La publicación de notas al feed de comunidad se retiró del editor web para igualar la UX móvil (solo Guardar / Borrar).
- La inserción de referencias cruzadas se retiró de los editores web y mobile por decisión de producto. La consulta de referencias del lector/área de estudio permanece disponible; el contenido que ya estaba insertado en notas no se modifica.
- El autoguardado actual usa el HTML comunicado por Tiptap. El comportamiento del iframe original se describe arriba como antecedente.
- El móvil ya no manda imágenes en base64: cuando inserta una foto sin conexión la deja como Data URI temporalmente, pero la sube y sustituye por su URL de `/uploads/` antes de guardar el contenido, así que `bible_notebook_notes.content` deja de recibir megas de base64 desde la app. La web nunca generó base64 (si la subida falla, avisa y no inserta). Detalle en [`docs-mobile/21-insercion-y-edicion-de-imagenes.md`](../docs-mobile/21-insercion-y-edicion-de-imagenes.md) §16.
- Los bloques insertados (versículo, diccionario, tabla) viven en `lib/note-editor-blocks.ts`, espejo del módulo móvil. La barra del bloque tiene dos filas: las acciones comunes (↑ ↓ Copiar Cortar Eliminar) y las del tipo; la tabla aporta **+ Fila / − Fila / + Col / − Col**, así que ya se puede cambiar el tamaño de una tabla después de insertarla (hasta 10 × 20, sin dejarla sin filas ni columnas). Las tablas de notas antiguas estrenan esos botones al abrirlas, porque la reparación rehace las barras con formato anterior. Incluye la reparación de bloques que el motor del `contenteditable` rompía al borrar justo encima o debajo (se perdía la barra de botones y el bloque quedaba inservible) y el borrado en dos pasos: la primera pulsación selecciona el bloque, la segunda lo elimina completo. Detalle y pruebas en [`docs-mobile/29-notas-bloques-de-contenido.md`](../docs-mobile/29-notas-bloques-de-contenido.md); verificación con `node scripts/test_note_blocks.cjs`.

## Regla de documentación para cambios web

Todo cambio que afecte código web debe actualizar o crear documentación dentro de `docs/`. Si también modifica comportamiento compartido con mobile, se actualiza además el documento correspondiente en `docs-mobile/`, manteniendo referencias cruzadas entre ambas implementaciones.

---

*Fin de la descripción del editor original.*

## Correcciones de guardado — 2026-10-30

En octubre se serializaron los envíos y se protegió la edición frente a respuestas tardías. La versión de diciembre amplía esa protección a la navegación y la recarga.

`PUT /api/notebooks/notes/:id` admite cambios parciales. Fijar etiquetas o mover una nota actualiza únicamente esos campos, sin volver a escribir título o contenido de una tarjeta antigua. Los tipos inválidos devuelven 400 y la libreta destino debe pertenecer a la misma cuenta. Se conserva la posibilidad de vaciar expresamente el contenido.

Pruebas: `npm run check:notes` y recorrido de navegador con respuesta retenida, edición posterior, error 503 al salir, reintento y recarga. El recorrido utiliza cuentas y base temporales.
