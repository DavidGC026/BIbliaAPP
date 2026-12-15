# 07 — API y capa offline

## Configuración

```typescript
// src/lib/config.ts
VITE_API_URL  → default https://biblia2.dvguzman.com
DEFAULT_BIBLE_ID = 149  // RVR1960
```

Todas las peticiones autenticadas llevan:

```http
Authorization: Bearer <token>
```

---

## Endpoints usados por el desktop

### Auth

| Método | Ruta                                | Uso                       |
| ------ | ----------------------------------- | ------------------------- |
| POST   | `/api/auth/login`                   | Login email               |
| POST   | `/api/auth/logout`                  | Cerrar sesión             |
| GET    | `/api/auth/me`                      | Perfil / revalidar sesión |
| GET    | `/api/auth/google?desktop=1&port=N` | Inicio OAuth Google       |

### Biblia (públicos o con token)

| Método   | Ruta                                             | Uso                          |
| -------- | ------------------------------------------------ | ---------------------------- |
| GET      | `/api/verse-of-the-day`                          | Inicio                       |
| GET      | `/api/bibles`                                    | Versiones                    |
| GET      | `/api/books?bible=`                              | Libros                       |
| GET      | `/api/verses?bible=&book=&chapter=`              | Capítulo                     |
| GET      | `/api/verses/bulk?bible=&book=`                  | Descarga offline (por libro) |
| GET      | `/api/search?bible=&q=`                          | Búsqueda online              |
| GET      | `/api/references?bible=&bookId=&chapter=&verse=` | Referencias cruzadas         |
| GET      | `/api/dictionary?…`                              | Diccionario Strong           |
| GET/POST | `/api/plans`                                     | Planes y progreso            |
| GET      | `/api/highlights/all`                            | Subrayados del usuario       |

### Comunidad e iglesia

| Método      | Ruta                                | Uso               |
| ----------- | ----------------------------------- | ----------------- |
| GET         | `/api/feed?type=following\|explore` | Feed              |
| POST        | `/api/feed/posts`                   | Publicar          |
| POST/DELETE | `/api/feed/posts/:id/like`          | Like              |
| GET         | `/api/groups`                       | Grupos            |
| POST        | `/api/groups/join`                  | Unirse por código |
| GET         | `/api/church-settings`              | Nombre iglesia    |

Implementación: `src/lib/api.ts`

### Actividad, administración y legal

| Método          | Ruta                      | Uso                             |
| --------------- | ------------------------- | ------------------------------- |
| GET/POST        | `/api/activity`           | Historial y registro de lectura |
| GET             | `/api/statistics`         | Progreso por libro              |
| GET/POST/DELETE | `/api/events`             | Calendario, RSVP y CRUD admin   |
| GET             | `/api/feed/announcements` | Anuncios oficiales              |
| GET             | `/api/unsplash`           | Buscar portadas e imágenes      |
| POST            | `/api/upload`             | Subir imágenes autenticadas     |
| POST            | `/api/legal/accept`       | Aceptación legal                |
| GET/POST        | `/api/admin/users`        | Usuarios administrados          |
| PUT/DELETE      | `/api/admin/users/:id`    | Editar/eliminar usuario         |
| GET             | `/api/admin/sections`     | Catálogo de permisos            |

---

## Sesión persistente

| Archivo lógico | Ubicación real (Tauri)                        |
| -------------- | --------------------------------------------- |
| `session.json` | `~/.local/share/com.bibliaapp.desktop/store/` |

Claves:

- `bibliaapp_session` — token Bearer
- `bibliaapp_user` — JSON `{ sessionToken, user }`; acepta el formato antiguo al restaurar

Comportamiento (`AuthContext`):

1. Al abrir: restaurar token + usuario del store
2. Si hay red: `GET /api/auth/me` para revalidar
3. Sin red: mantener sesión cacheada
4. Solo **401** o una respuesta explícita `user: null` invalidan la sesión

Código: `src/lib/sessionStore.ts`, `src/context/AuthContext.tsx`

---

## SQLite offline (Biblia + anotaciones)

| Archivo        | Ubicación                       |
| -------------- | ------------------------------- |
| `bibliaapp.db` | Gestionado por Tauri plugin-sql |

### Tablas

```sql
-- Biblia
bibles (incluye capabilities_json), books, verses
-- Estudio
dictionary_entries, cross_references, study_chapters
-- Sync y cola (como móvil)
meta, notebooks, notes, highlights, favorites, verse_notes
```

### Capa `repo.ts`

| Función                                       | Online        | Offline              |
| --------------------------------------------- | ------------- | -------------------- |
| `repoListBibles`                              | API + cache   | SQLite               |
| `repoListBooks` / `repoGetVerses`             | API           | SQLite si descargada |
| `repoSearchVerses`                            | `/api/search` | `LIKE` local         |
| `repoListNotebooks` / notas                   | sync + API    | SQLite               |
| `repoGetHighlights` / favoritos / verse notes | sync + API    | SQLite               |
| `downloadBible`                               | API           | Escribe SQLite       |

Sync: `lib/sync.ts` — `syncAll()` en login y al reconectar.

El caché respeta `canDownload`: no almacena capítulos de versiones solo online y elimina descargas cuyo permiso haya sido retirado.

### Garantías offline en v0.3.3

| Área | Sin conexión |
| ---- | ------------ |
| Sesión | Restaura usuario y permisos cacheados; solo un 401 o perfil explícitamente nulo borra la sesión |
| Biblia descargada | Lectura por libro/capítulo y búsqueda local; se prioriza una versión marcada `downloaded = 1` |
| Libretas y notas | Listar, crear, editar y eliminar en SQLite, incluyendo imágenes `data:` y autoguardado |
| Lector | Subrayados, favoritos y notas de versículo se escriben primero en SQLite |
| Sincronización | Cinco colas privadas; una sola sincronización concurrente y reintento al reconectar |
| Inicio | Notas/favoritos/subrayados locales, último pasaje, nombre de iglesia y último versículo diario cacheado |

Los datos privados se vinculan mediante `meta.offline_user_id`. Si inicia sesión una cuenta distinta, se eliminan las tablas privadas de la cuenta anterior antes de sincronizar; las Biblias descargadas se conservan y el catálogo de licencias vuelve a validarse online.

Comunidad, grupos, administración, RSVP, búsquedas Strong/referencias y cargas al servidor requieren red por naturaleza. La app sigue abriendo y el lector/notas permanecen operativos, pero esas acciones no se presentan como sincronización offline. Diario y libros de estudio todavía son online, tal como registra [02-progreso-plan.md](./02-progreso-plan.md).

Referencia: `mobile/lib/offline/*`, `mobile/lib/sync.ts`.

---

## Google OAuth (desktop)

Flujo actual (**no** usa `bibliaapp://`):

1. Frontend: `invoke('start_google_oauth_listener')` → puerto aleatorio
2. Abre `{API}/api/auth/google?desktop=1&port={puerto}`
3. Backend state: `desktop:{port}:{nonce}`
4. Tras Google, callback redirige a `http://127.0.0.1:{port}/callback?token=…`
5. Rust emite evento `google-oauth-callback` → `applySession`

Detalle backend: [08-backend-desktop.md](./08-backend-desktop.md)

---

## Anotaciones y favoritos

| Capa                                             | Uso                 |
| ------------------------------------------------ | ------------------- |
| `repo.repoGetHighlights` / `repoSetHighlights`   | Resaltados          |
| `repo.repoGetChapterNotes` / `repoSaveVerseNote` | Notas por versículo |
| `repo.repoListFavorites` / `repoAddFavorite`     | Favoritos           |

Implementado en `BibleReader` y `FavoritesPage`. Sync offline vía `lib/sync.ts`.

---

## Notificaciones

| Endpoint                        | Uso                     |
| ------------------------------- | ----------------------- |
| `GET /api/notifications`        | Lista + unreadCount     |
| `POST /api/notifications/read`  | Marcar leídas           |
| `GET /api/notifications/stream` | SSE (Bearer en desktop) |

---

## Self-check

```bash
npm run check   # src/lib/__check__.ts
```

Verifica helpers de errores auth y parseo de URLs OAuth.


## Descargas persistentes y estudio (0.3.6)

`offlineDownloadManager.ts` es una cola compartida entre pantallas. Conserva las tareas pendientes en `meta.offline_download_queue_v1`; cerrar una pantalla o minimizar la ventana no destruye el trabajo. Al volver a abrir el proceso, las tareas pendientes retoman sus bloques completos. Los fallos de red se muestran con **Reintentar**. Un equipo apagado o suspendido no descarga.

Las Biblias guardan un checkpoint por libro y Strong/referencias uno por página. `withWriteTransaction` agrupa las sentencias y llama a `offline_write_batch` en Rust: SQLx ejecuta todas en la misma conexión y confirma datos y checkpoint juntos. Las escrituras JS se serializan para evitar que otros cambios entren en una transacción que después falle. El esquema añade tablas sin borrar notas, favoritos o Biblias existentes.

`studyRepository.ts` guarda interlineal y comentarios por capítulo y recurre a la copia local cuando no hay red. La descarga de un libro omite los capítulos guardados; **Actualizar** los vuelve a consultar. Strong, referencias y el mapa usan `repo.ts` y sus almacenes locales. Sin una Biblia descargada, las referencias pueden mostrar la cita sin el texto del destino.

Nuevos endpoints de lectura: `/api/dictionary?export&dict=strong&page=…`, `/api/references?export&page=…`, `/api/interlinear` y `/api/commentaries`. Los errores de autorización no se convierten en lecturas desde caché.

## Funciones compartidas con web y móvil

- `/api/games/content`, `/api/games/progress` y `/api/admin/games/content`: contenido, progreso y edición de juegos, con autenticación Bearer.
- `/api/prayers`, `/api/friends`, `/api/users/search`, `/api/profile/:username` y `/api/profile/:username/follow`: oración, amistades y perfiles.
- `/api/discipleship`: solicitudes, respuesta y progreso de discípulos autorizados.
- `/api/groups/preview`, `/api/groups/join` y `PUT /api/groups/:id`: vista previa, entrada al grupo y renovación de invitación. El QR se dibuja localmente con `qrcode.react`.

La caché SWR se reinicia al cambiar de usuario. El progreso de juegos mantiene claves por cuenta. La base SQLite conserva el aislamiento de notas y anotaciones que ya aplicaba `prepareOfflineForUser`.

## Mantener las fuentes comunes

Desde la raíz de `desktop/`:

```bash
npm run sync:shared
npm run check
cargo test --manifest-path src-tauri/Cargo.toml --lib offline::tests
npm run build
```

`sync:shared` adapta los componentes de juegos de `../components/games` y los almacenes/cola de `../mobile/lib`, sin reescribir archivos cuyo contenido no cambió. Las reglas y hooks de juegos se importan directamente desde `../lib/games`. Los archivos generados indican su fuente: se modifican en origen y se sincronizan, para evitar divergencias. Para regenerarlos se necesita también el checkout de `mobile/`; construir los archivos ya generados no lo requiere.

`check:downloads` ejecuta la misma prueba de interrupciones de móvil con el adaptador de Tauri y una base SQLite temporal real mediante Python 3. Comprueba reanudación, deduplicación, fallo al escribir el checkpoint, escrituras independientes y ejecución sin módulo Android. La prueba Rust comprueba el commit/rollback del comando con SQLx real.


## Qué funciona sin Internet en PC

El instalador incluye la interfaz, pero los textos y las colecciones de estudio se guardan desde **Descargas**. Conviene iniciar sesión antes de desconectarse y mantener esa sesión guardada.

| Función | Disponibilidad sin conexión |
| --- | --- |
| Lectura, comparación y búsqueda bíblica | Sí, con las versiones descargadas. Comparar requiere las dos Biblias. |
| Strong, referencias y mapa | Sí, con sus colecciones descargadas. El texto de una referencia necesita también la Biblia correspondiente. |
| Interlineal y comentarios | Sí, con el libro o capítulo guardado. Los comentarios se descargan para la versión elegida; la colección no cubre todos los pasajes. |
| Libretas, notas, subrayados y favoritos | Se consultan las copias locales y se guardan cambios pendientes para sincronizarlos al recuperar la conexión. |
| Juegos | Juego libre, partidas y progreso locales. El reto diario requiere haber obtenido el reto de esa fecha; actualización y sincronización necesitan Internet. |
| Versículo del día | Puede mostrar el último guardado. No genera automáticamente el calendario de los días siguientes sin conexión. |
| Comunidad, grupos, amigos, oración, discipulado, administración y notificaciones | Requieren conexión con el servidor. |
| Audio | Kokoro necesita conexión. La alternativa del sistema depende de que el equipo tenga una voz local disponible. |
| Imágenes y recursos externos | Descargar fondos o imágenes nuevos requiere conexión; una URL guardada no equivale a una imagen descargada. |

### Guardar comentarios para leer sin conexión

En **Descargas**, busca **Estudio por libro**, elige **Comentarios**, la versión y el libro, y pulsa **Descargar libro**. Espera a que termine. Los capítulos consultados en línea también se guardan si el dispositivo permite la escritura. **Actualizar** vuelve a consultar los capítulos, incluidos los que antes no tenían contenido publicado.

Desde 0.3.8, abrir **Notas & Estudio → Comentarios** activa la consulta directamente. La opción de **Lectura → Comentarios debajo de los versículos** controla la presentación dentro del texto. El panel distingue una consulta en curso, una descarga ausente, un error de red y un capítulo sin contenido publicado.

Pruebas: `npm run check:reader` comprueba el flujo visual y las respuestas demoradas; `npm run check:study` ejecuta el almacenamiento real sobre SQLite temporal, bloquea los transportes remotos y recarga los repositorios antes de comprobar sus copias locales. `npm run check:downloads` comprueba la cola y su reanudación.

## Búsqueda local en español · 0.4.4

El módulo compartido `offline/bibleStore.ts` genera un patrón para SQLite
con las variantes de cada letra. Los símbolos de búsqueda de SQLite se
tratan como texto. La búsqueda funciona con las descargas existentes.

## Reparación de descargas con el lector abierto · 0.4.3

Al reconectar, la aplicación consulta las referencias divididas para cada
edición descargada que aún necesita la reparación. La transacción conserva
las anotaciones y solo cambia los versículos guardados. Una vez confirmada,
el lector actualiza la selección y el texto visible sin reabrir el capítulo.
Si la escritura falla, conserva la copia anterior y reintenta más tarde.

Ver [integridad del texto bíblico](../../docs/integridad-versiculos.md).

## Sesión y concurrencia — 0.4.1 (2026-10-30)

`AuthContext` reutiliza `createSessionController` de Android mediante `npm run sync:shared -- --auth-only`. La preparación de datos privados se serializa antes de publicar la cuenta; las Biblias descargadas se conservan. La caché antigua de Tauri se migra en lectura y se liga a su token antes de reemplazarlo, evitando cruces de perfiles si se interrumpe una escritura.

El token renovado se guarda y pasa a la siguiente petición. Un 403, error de red, HTML de un proxy o JSON incompleto conserva la sesión. `/me` tiene un tiempo límite de 15 segundos. Las consultas simultáneas se agrupan y se descartan respuestas de sesiones anteriores. Cerrar sesión limpia inmediatamente el estado local y revoca en segundo plano la credencial capturada, aunque haya otra cuenta iniciando sesión.

`npm run check:auth` comprueba renovación, cierre, respuestas atrasadas, caché antigua/dañada y persistencia explícita del adaptador Tauri. La prueba sustituye el host del plugin; usa el adaptador y proveedor React reales.

## Texto de versículos divididos · 15 de diciembre de 2026

`src/lib/offline/verseRepair.ts` consulta una vez por edición pendiente
`/api/verses/bulk?bible=<id>&repair=1`. Actualiza las referencias que ya
estaban guardadas y confirma la revisión en la misma transacción de Tauri.
La base existente conserva sus notas, favoritos, lecturas y datos pendientes.
La primera conexión permite recuperar lo que faltaba. Si se interrumpe la
actualización, el lector mantiene la copia y lo vuelve a intentar.

Las búsquedas por capítulo, rango y enlace funcionan con versiones descargadas.
Comprobar «Salmos 119» sin internet y que al cambiar de edición se repita la
consulta. Buscar y copiar Juan 12:36 en RVR1960 debe mostrar un único número
y ambas partes. La vista de favoritos lee el texto corregido desde `verses`.

Para regenerar solo estas fuentes desde el árbol completo, usar
`npm run sync:shared -- --bible-only` en escritorio. La prueba de regresión
con ambos repositorios se ejecuta desde la raíz con
`node scripts/test_verse_integrity.cjs`.

Descargas obtiene el contador desde SQLite y, si todavía no existe el
catálogo, muestra una opción para reintentar. Una respuesta HTTP 503 al
consultar licencias conserva la copia previa. La revocación confirmada en
el catálogo también alcanza los capítulos sueltos. El registro del favorito
se conserva, pero su texto local requiere permiso de descarga.
