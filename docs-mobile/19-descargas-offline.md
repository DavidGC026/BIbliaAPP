# 19 — Descargas offline

Mejoras móviles (julio 2026) para que descargar Biblias y contenido de estudio sea más visible y no dependa de permanecer dentro de la pantalla.

---

## Búsqueda sin conexión en 4.5.4

En una descarga de RVR1960, desconectar la red y buscar «Entre tanto que
teneis la luz». Debe aparecer Juan 12:36 completo con la tilde en «tenéis».
Probar también «TENÉIS LA LUZ» y comprobar el texto al copiarlo. La
comparación se hace al buscar, sin modificar la descarga.

## Visibilidad

Antes, las descargas estaban principalmente en **Perfil → Descargas offline**.

Ahora también aparecen en:

- **Biblia**, justo debajo de las pestañas, con una banda “Descargar Biblia para leer sin conexión”.
- **Lector bíblico**, con un botón de descarga en la cabecera del capítulo.

Ajuste posterior (julio 2026): la banda de Biblia dejó de ser permanente porque estorbaba en el uso diario. Ahora solo aparece cuando **no hay ninguna Biblia descargada** y se oculta sola a los **10 segundos** (o al tocarla). Los accesos del lector y de Perfil siguen siempre disponibles.

---

## Cola de descargas

Archivo: `mobile/lib/offlineDownloadManager.ts`.

El gestor centraliza:

- Biblias completas.
- Diccionario Strong.
- Referencias cruzadas.

La pantalla `mobile/app/downloads.tsx` ya no ejecuta descargas directamente; encola tareas y se suscribe al progreso.

---

## Segundo plano (Android, 4.4.1)

El módulo local `mobile/modules/offline-downloads` ejecuta la cola mediante
`HeadlessJsTaskService`, con una notificación de progreso y servicio `dataSync`.
Mantiene la CPU activa durante la descarga sin encender la pantalla. Cambiar
de app, bloquear la pantalla o retirar la actividad de recientes no detiene
el servicio en Android estándar.

La cola continúa en SQLite (`meta.offline_download_queue_v1`). Las Biblias
conservan los libros completos; Strong y las referencias conservan cada
página importada. Filas y punto de reanudación se confirman en una misma
transacción. Las escrituras de otras secciones esperan fuera de esa
transacción para que un fallo no revierta también sus cambios. Interlineal
y comentarios ya conservaban los capítulos completos.

El servicio termina con la cola, también si hay errores. Respeta el límite
de seis horas de Android 15+ y libera el bloqueo de CPU. Tras apagar el
teléfono, forzar la detención o perder el proceso, se retoman las tareas
pendientes al abrir la app; los errores de red se pueden reintentar sin
descargar de nuevo los bloques confirmados. No se inicia un servicio desde
el arranque del teléfono.

Requiere un APK nuevo: Expo Go, los APK anteriores e iOS mantienen el
funcionamiento dentro de la app, y la pantalla muestra esa limitación.

Referencias: [Headless JS](https://reactnative.dev/docs/headless-js-android),
[servicio dataSync](https://developer.android.com/develop/background-work/services/fgs/service-types#data-sync),
[límites de Android](https://developer.android.com/develop/background-work/services/fgs/timeout).

---

## Archivos tocados

| Archivo | Cambio |
|---------|--------|
| `mobile/lib/offlineDownloadManager.ts` | Cola singleton, progreso, persistencia y reanudación |
| `mobile/app/_layout.tsx` | Hidratación de la cola al iniciar |
| `mobile/app/downloads.tsx` | UI más visible, progreso y tareas en segundo plano de app |
| `mobile/app/(tabs)/bible.tsx` | Acceso visible a Descargas desde Biblia |
| `mobile/components/BibleReader.tsx` | Botón de Descargas en cabecera del lector |

---

## Cómo probar

```bash
cd mobile
npm run android
```

1. Abre **Biblia** y toca la banda de descarga.
2. Descarga una versión bíblica.
3. Cambia de app y bloquea la pantalla; comprueba el avance en la notificación.
4. Vuelve a **Descargas** y confirma que el progreso sigue y la notificación desaparece al terminar.
5. Fuerza el cierre durante una descarga y abre la app: debe retomar libros/páginas confirmados.
6. Corta la red y reintenta: las referencias no deben duplicarse.

`npm run check:downloads` verifica con SQLite real la reanudación, el rollback
de filas y checkpoint, las escrituras simultáneas y la recuperación de la
cola. La prueba sustituye el puente Android: bloquear la pantalla se valida
por separado en un dispositivo/emulador.

## Versículos divididos en varias partes · 15 de diciembre de 2026

El lector y las descargas reúnen todas las partes antes de guardarlas en
SQLite. La búsqueda de Biblia y el selector de versículos de las notas usan
`lib/repo.ts`. Una referencia directa como «Salmos 119» devuelve los 176
números también sin conexión si está descargada la versión. Cambiar de
versión repite la consulta y descarta las respuestas de la edición anterior.

`mobile/lib/offline/verseRepair.ts` actualiza las copias anteriores al cargar
el catálogo o recuperar la conexión. Basta con abrir la app con internet.
La consulta requiere permiso de descarga y tiene un límite de cuatro
segundos. Solo se actualizan los versículos divididos que ya existen en el
dispositivo. Los cambios y la marca de revisión se confirman juntos.
Una interrupción conserva la copia, la cola y los datos personales.

Ver [contrato, fuentes y pruebas](../docs/integridad-versiculos.md).
Para comprobar una actualización, abrir Juan 12:36 en RVR1960 con una
descarga anterior y una nota pendiente. Seleccionar el versículo y reconectar
sin salir del lector. Comprobar que aparecen las dos partes de inmediato y
que la selección sigue activa. Copiarla y buscar una frase de la primera
parte. Cerrar y volver a abrir la app sin red. Debe aparecer una sola vez el
número 36 con las dos partes, la nota y el favorito.

Descargas usa el mismo catálogo que el lector y consulta el número de
versículos en SQLite incluso sin internet. Si nunca se cargó el catálogo,
indica que hace falta una conexión y ofrece **Reintentar**. Una versión sin
permiso de descarga deja de estar disponible sin conexión. Los errores de
red o HTTP 503 conservan las copias anteriores.
