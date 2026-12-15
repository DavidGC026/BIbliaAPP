# Control de acceso a Biblias y variantes web/backend

Fecha de implementación: 15 de julio de 2026.

Este documento registra los cambios ya implementados en la aplicación web Next.js y su API. La integración con API.Bible todavía está pendiente.

## Modelo de licencias

Se agregó `lib/bible-access.ts` como autoridad central del catálogo bíblico. Cada traducción puede declarar:

```text
catalog_scope = public | internal
status = active | disabled | revoked
can_read
can_download
can_copy
can_share
can_create_images
can_use_audio
cache_max_age_days
```

Las tablas necesarias están definidas en [`002-bible-licensing.sql`](./002-bible-licensing.sql):

- `bible_licenses`: metadata legal, estado y capacidades por traducción;
- `user_bible_entitlements`: autorización individual, opcionalmente con vencimiento.

Los roles incluidos en `INTERNAL_BIBLE_ROLES` pueden leer el catálogo interno. El valor predeterminado es `admin`. Los demás usuarios necesitan un entitlement vigente.

Un entitlement implementa un permiso existente; no crea derechos de distribución.

## Comportamiento seguro en producción

En `NODE_ENV=production` el catálogo se cierra por seguridad cuando:

- no existe `bible_licenses`;
- falla la consulta de licencias;
- una Biblia no tiene metadata;
- su estado no es `active`;
- `can_read` no es verdadero.

En desarrollo se conserva compatibilidad temporal con bases antiguas para no impedir la migración local.

El endpoint `/api/bibles` devuelve únicamente traducciones accesibles y un `defaultBibleId` válido. `DEFAULT_PUBLIC_BIBLE_ID` permite seleccionar la traducción pública predeterminada.

## Endpoints protegidos

Se agregó validación de lectura a:

```text
GET /api/books
GET /api/verses
GET /api/search
GET /api/references
GET /api/verse-of-the-day
GET/POST /api/highlights
GET /api/highlights/all
GET/POST /api/favorites
```

`GET /api/verses/bulk` requiere específicamente `canDownload`. Una traducción inaccesible devuelve `404`; una acción no permitida devuelve `403`.

La búsqueda valida también el Bible ID incluido dentro de enlaces de pasajes, cerrando el bypass que permitía consultar otra traducción mediante una URL.

Favoritos y subrayados filtran los resultados según el catálogo visible para impedir que textos previamente guardados reaparezcan después de perder acceso.

## Cambios en la web

Los componentes web dejaron de asumir que RVR1960/ID `149` siempre está disponible:

- lector bíblico;
- versículo del día;
- explorador y mapa de referencias;
- inserción de versículos en notas.

Todos seleccionan `defaultBibleId` o la primera Biblia autorizada.

El lector y el versículo del día consultan `canCopy`, `canShare` y `canCreateImages` antes de ofrecer esas acciones. Estos controles de interfaz complementan la autorización del servidor, pero no sustituyen la licencia.

## OAuth de variantes móviles

El flujo Google OAuth acepta únicamente las variantes conocidas `public` e `internal`. La variante se incorpora al estado firmado por el flujo y el callback utiliza:

```text
bibliaapp://auth/google
bibliaapp-internal://auth/google
```

No se acepta un redirect arbitrario enviado por el cliente.

## Estado en producción (15 de julio de 2026)

La migración ya está aplicada en `bibliadb`. Dos correcciones sobre el SQL original:

- `bible_bibles` es **MyISAM** con `idBible INT UNSIGNED`; no admite foreign keys desde
  InnoDB. `002-bible-licensing.sql` se corrigió: `bible_id` es `INT UNSIGNED` y se eliminó
  la FK hacia `bible_bibles` (la integridad queda a nivel de aplicación). La FK hacia
  `users` se conserva.
- Las 6 Biblias existentes (RV60 `1`, NBLA `103`, NTV `127`, NVI `128`/`1637`, RVR1960 `149`)
  se registraron como `public`/`active` con todas las capacidades y
  `license_name = 'Pendiente de clasificar'`, para restaurar el comportamiento previo.
  **Pendiente: clasificar la licencia real de cada traducción** (NBLA, NTV y NVI son
  traducciones protegidas; ver `mobile/docs-faltantes/`).

`DEFAULT_PUBLIC_BIBLE_ID=149` quedó definido en `.env.local` (el contenedor monta el repo
en `/app`), de modo que `defaultBibleId` sigue siendo RVR1960 como antes.

## Activación

Antes de desplegar el nuevo control en producción:

1. Aplicar [`002-bible-licensing.sql`](./002-bible-licensing.sql).
2. Registrar cada Biblia existente con su licencia y capacidades reales.
3. Marcar como `internal` toda traducción protegida que cuente con autorización para el equipo.
4. Registrar RVR1909 u otra traducción abierta como `public` y `active`.
5. Definir `DEFAULT_PUBLIC_BIBLE_ID` con el ID real de esa traducción.
6. Asignar entitlements a integrantes que no sean administradores.
7. Probar catálogo, capítulos, búsqueda y bulk con usuario anónimo, usuario normal y administrador.

No debe desplegarse el código de cierre estricto sin aplicar antes la migración y cargar al menos una Biblia pública, porque el resultado esperado sería un catálogo vacío.

## Pendientes relacionados

- Eliminar efectivamente cuentas y datos desde el backend.
- Moderación, reportes y bloqueo para reactivar la comunidad pública.
- Completar metadata y evidencia legal de cada traducción.
- Adaptar completamente la aplicación de escritorio a las capacidades.
- Implementar API.Bible siguiendo el plan en `mobile/docs-faltantes/07-integracion-api-bible.md`.

## Recuperación de texto y permisos · 15 de diciembre de 2026

`/api/verses/bulk?repair=1&bible=<id>` vuelve a exigir `canDownload` antes
de entregar los [versículos con varias partes](./integridad-versiculos.md).
El catálogo y las respuestas de lectura y descarga se sirven con
`Cache-Control: private, no-store`.

En producción, si falla la consulta de licencias o de permisos individuales,
el catálogo devuelve HTTP 503 sin detalles internos. Esto mantiene cerrado el
acceso al servidor y permite distinguir una interrupción de una respuesta
válida sin ediciones autorizadas. Una revocación confirmada en el catálogo se
aplica a las descargas completas y a los capítulos guardados por separado.
