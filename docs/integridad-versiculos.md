# Integridad del texto bíblico · 15 de diciembre de 2026

## Unidad de lectura

Un versículo se identifica por edición, libro, capítulo y número. La fuente
`bible_verses` puede guardar varias partes con la misma referencia. La revisión
de las seis ediciones encontró 147 referencias repartidas entre 65 pasajes.
Hay 134 de dos partes y 13 de tres. Conservar solo la última descarta 160
fragmentos en cada cliente.

En [lib/verse-fragments.ts](../lib/verse-fragments.ts), `mergeVerseFragments`
recibe filas de una sola edición, las ordena por libro, capítulo, versículo e
`idVerse` ascendente y conserva el primer ID. Entre dos partes quita los
espacios del borde común e inserta un espacio. Deja intactos los espacios
interiores, la puntuación y los textos de una sola fila. Es el orden de
importación disponible en la base. La revisión mide la fidelidad a esa fuente.

- `GET /api/verses?bible=149&book=43&chapter=12` y
  `GET /api/verses/bulk?bible=149&book=43` devuelven una entrada para Juan
  12:36. Ambas incluyen las dos partes en el mismo campo `text`. La lectura
  requiere `canRead` y la descarga `canDownload`.
- La búsqueda de texto limita por referencia antes de recuperar sus partes.
  La coincidencia puede caer en cualquier parte o cruzar la separación.
  El servidor reúne las filas completas para devolver el texto. Las búsquedas
  directas por capítulo o rango usan ese mismo lector.
- El versículo diario, las referencias cruzadas y los juegos siguen el mismo
  orden. Favoritos, subrayados y notas reúnen las filas por ID de anotación.
  Una nota se sigue mostrando aunque la traducción carezca de ese número.

## Reparar una copia anterior

`GET /api/verses/bulk?bible=149&repair=1` exige `canDownload`. Devuelve
`{repair: 1, bibleId: 149, total: 7, verses: [...]}` sin caché HTTP. El servidor
calcula qué referencias tienen varias partes en esa edición. Una edición sin
divisiones devuelve una lista vacía. El número de versículos descargados mide
referencias distintas y puede seguir igual después de la reparación.

En Android y escritorio la actualización se inicia al cargar el catálogo,
recuperar la conexión o consultar una descarga pendiente de reparar. Las
lecturas concurrentes comparten la solicitud por edición. El cliente valida
la revisión, la edición, la cantidad y las filas. Actualiza únicamente las
referencias que ya tiene en SQLite y confirma la marca
`meta.bible_fragments_v1:<id>` en la misma transacción. Si se interrumpe,
se conserva la copia previa. La siguiente conexión o consulta lo reintenta.
Las notas, borradores, favoritos y subrayados quedan intactos. Las vistas
locales de favoritos consultan el texto corregido cuando está disponible.

Después de confirmar los cambios en SQLite, el lector abierto recibe el
texto reparado de su edición sin recargar el capítulo. Se conserva la
selección. Si una lectura anterior termina más tarde, el cliente comprueba
el libro, capítulo, número y fragmento final antes de sustituirlo. Un fallo
de escritura no cambia el texto visible.

Conviene publicar la API antes de distribuir los clientes. Las aplicaciones
anteriores reciben el texto unido en las lecturas nuevas. Las copias ya
guardadas requieren el cliente actualizado y una conexión para recuperar
las partes que faltaban. Un servidor anterior que no reconoce `repair=1`
deja la actualización pendiente.

## Frases con y sin tilde

En Android 4.5.4 y escritorio 0.4.4 se comparan las letras acentuadas y
sus variantes sin tilde al buscar en SQLite. Se agrupan letras en el patrón
`GLOB` enviado como parámetro. Los signos `*`, `?`, `[` y `]` se escapan
como literales. La edición, el número de versículo, los límites de texto
libre y las reglas de referencias se mantienen. La lectura y la copia usan
el texto de la edición.

## Comprobación

Desde la raíz, con Node 24 y las dependencias de desarrollo web instaladas,
ejecutar `node scripts/test_verse_integrity.cjs`. En un árbol con las tres
aplicaciones se prueban también los repositorios de Android y escritorio.
La prueba genera textos ficticios para las 147 referencias del informe y
ejecuta las consultas sobre SQLite en memoria. Adapta la sintaxis de
`GROUP_CONCAT` y `MOD` de MariaDB y sustituye los puentes nativos. Incluye
lectura, búsqueda, copia, descarga, reparación, fallo de escritura, reinicio
y conservación de cambios pendientes.

Para actualizar los módulos compartidos, ejecutar desde la raíz
`node mobile/scripts/sync_bible.cjs` y después
`node desktop/scripts/sync_shared.cjs --bible-only`. El control
`node mobile/scripts/sync_bible.cjs --check` compara con las fuentes web
cuando están presentes. Las copias generadas permiten probar cada cliente
en su repositorio independiente.
