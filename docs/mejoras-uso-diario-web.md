# Mejoras de uso diario en la web (portadas del plan maestro móvil)

Fecha: julio 2026

## Origen

[docs-mobile/20-plan-maestro-mejoras-generales.md](../docs-mobile/20-plan-maestro-mejoras-generales.md)
documenta mejoras ya hechas en la app móvil. Este documento registra cuáles se
portaron a la web y cuáles quedan pendientes.

## Portado a la web

### 1. Continuar lectura (móvil: "Continuidad de lectura")

- [`lib/reader-state.ts`](../lib/reader-state.ts) — `saveLastReading()` /
  `loadLastReading()` guardan en `localStorage` (`biblia_last_reading`) la
  Biblia, libro, capítulo y nombre del libro de la última lectura. Igual que en
  móvil, la preferencia es local al dispositivo, no viaja con la cuenta.
- [`components/bible-reader/index.tsx`](../components/bible-reader/index.tsx):
  - guarda la posición cada vez que se resuelve un capítulo;
  - al abrir **Leer** sin navegación explícita (sin props de navegación ni
    query params `?book=&chapter=`), restaura la última posición en lugar de
    empezar siempre en Génesis 1. Los deep links y la navegación interna
    (búsqueda, favoritos, referencias) siguen teniendo prioridad.
- [`components/dashboard.tsx`](../components/dashboard.tsx) — tarjeta
  **Continuar lectura** bajo el versículo del día con la referencia
  (`Juan 3`, por ejemplo); al tocarla abre el lector en ese capítulo vía
  `handleSelectVerse`.

### 2. Recientes inteligentes en Inicio (móvil: "Recientes inteligentes")

En [`components/dashboard.tsx`](../components/dashboard.tsx), para usuarios con
sesión:

- **Favoritos recientes** — hasta 3 desde `/api/favorites` (ya ordenados por
  fecha en el API), con texto del versículo y navegación directa al pasaje.
- **Subrayados recientes** — hasta 3 desde `/api/highlights/all`, igual.
- Ambos bloques enlazan a las secciones completas (`favorites`, `highlights`).
- El Dashboard recibió la prop `onSelectVerse` (conectada a
  `ctx.handleSelectVerse` en
  [`lib/app-section-registry/sections.client.tsx`](../lib/app-section-registry/sections.client.tsx))
  para abrir el lector en un versículo puntual.

Los devocionales recientes ya existían en la web.

### 3. Historial de búsqueda (móvil: "Búsqueda universal — historial local")

- [`lib/search-history.ts`](../lib/search-history.ts) — últimas 10 búsquedas en
  `localStorage` (`biblia_search_history`), sin duplicados
  (case-insensitive).
- [`components/search-advanced.tsx`](../components/search-advanced.tsx) —
  chips de **Búsquedas recientes** debajo del formulario antes de enviar una consulta.
  Tocar un chip repite la búsqueda, la `×` quita una entrada y **Borrar todo**
  vacía el historial. Cada búsqueda exitosa se registra.
- Nota: el buscador interno del lector
  ([`components/bible-reader/reader-search.tsx`](../components/bible-reader/reader-search.tsx))
  conserva su propio historial (`recent_searches`).

### 4. Acciones rápidas configurables

- [`lib/home-actions.ts`](../lib/home-actions.ts) centraliza el catálogo web,
  la validación y la persistencia local.
- [`components/home-quick-actions.tsx`](../components/home-quick-actions.tsx)
  permite activar o desactivar accesos desde Inicio, conservando al menos uno.
- La web ofrece solo destinos reales: lectura, búsqueda, notas, estadísticas,
  actividad, diccionario y comunidad. Las descargas nativas y la creación de
  imagen desde una selección no se presentan como rutas independientes.

### 5. Preferencias completas del lector

- [`lib/reader-preferences.ts`](../lib/reader-preferences.ts) guarda tamaño,
  densidad, alineación y tema, y migra la clave anterior `bible_font_size`.
- [`components/bible-reader/reader-settings.tsx`](../components/bible-reader/reader-settings.tsx)
  presenta controles equivalentes a mobile.
- El lector ofrece Auto, Claro, Sepia, Noche y Contraste, además de lectura
  amplia/compacta y alineación izquierda/justificada.

La auditoría y sus decisiones completas están en
[`docs/auditoria-paridad-mobile-web-julio-2026.md`](auditoria-paridad-mobile-web-julio-2026.md).

## Pendiente de portar (candidatos siguientes)

| Mejora móvil | Estado en web | Notas |
|--------------|---------------|-------|
| Compartir unificado (`mobile/lib/share.ts`) | Parcial | El lector y el versículo del día comparten con formatos propios; falta un módulo común con formato/créditos consistentes. |
| Onboarding ligero descartable | No | Siguiente candidato corto; debe enlazar a destinos web reales. |
| Búsqueda universal multifuente | No | La búsqueda web actual es bíblica; falta agregar notas, devocionales y diccionario. |
| Exportar notas a PDF | No | En móvil usa `expo-print`; en web podría hacerse con la impresión del navegador. |
| Descargas offline | No aplica | Es una capacidad nativa; la web es siempre online. |

## Verificación

```bash
npx tsc --noEmit
```

Pruebas manuales:

1. Abrir **Leer**, navegar a un libro/capítulo, recargar la página y volver a
   **Leer**: debe restaurar la última posición.
2. En el Dashboard debe aparecer **Continuar lectura** con esa referencia y
   abrir el lector al tocarla.
3. Un deep link (`/?book=43&chapter=3&verse=16`) debe seguir teniendo
   prioridad sobre la restauración.
4. Con sesión: marcar un favorito y un subrayado, volver al Dashboard y ver
   los bloques de recientes; tocar uno abre el lector en el pasaje.
5. En **Buscador Avanzado**: buscar algo, vaciar el campo y ver el chip;
   tocarlo repite la búsqueda; probar quitar uno y "Borrar todo".


## Ampliación del versículo del día (2026-09-06)

Se agregaron 60 pasajes al calendario común de web, móvil y desktop: la base existente pasó de 23 a 83 pasajes distintos, repartidos entre 366 fechas, conservando la lectura del día de actualización. El catálogo base de `lib/daily-verses.ts` tiene 82 pasajes y el programa conserva también los pasajes propios que ya existan en la base.

`scripts/seed_daily_verses.ts` muestra el plan por defecto; `--apply` guarda un respaldo, valida los textos y aplica una transacción sin truncar la tabla. Repetir la actualización no duplica pasajes ni vuelve a reorganizar un calendario ya actualizado.

## Revisión general de las tres aplicaciones — 2026-10-30

Seguimiento del 2026-11-03: las dependencias se corrigieron en una nueva revisión.
La auditoría completa de web y escritorio está en cero; Android conserva nueve
entradas bajas por `deepmerge`, con protección local verificada y sin ocultar el
aviso. Detalle y mantenimiento en
[seguridad de dependencias](../docs-mobile/42-seguridad-dependencias.md).

Se corrigieron pérdidas de cambios en notas web, actualizaciones parciales de metadatos, errores del reproductor en web/escritorio y condiciones de carrera al restaurar/cerrar sesión en escritorio. Detalle en [notas](notas-web-paridad-movil.md), [audio](lector-audio-tts-kokoro.md), [sesión de escritorio](../desktop/docs/07-api-y-offline.md) y [autenticación móvil](../docs-mobile/06-autenticacion.md).

La compilación web vuelve a comprobar TypeScript (`ignoreBuildErrors: false`). Las pruebas de JSDOM definen `navigator` explícitamente para funcionar con Node 24. Next se actualizó a 16.4.3 y Sharp a 0.35.5. En la entrega del 30 de octubre, shadcn pasó a ser una dependencia de compilación porque solo se importaba su CSS; el 3 de noviembre se retiró el generador y se conservó ese CSS con su licencia.

La auditoría npm del **30 de octubre** no reportaba vulnerabilidades de producción en web ni avisos en escritorio. Las herramientas web tenían tres entradas bajas por `deepmerge`, sin versión corregida publicada; Android tenía 14 entradas (6 altas y 8 bajas, incluyendo paquetes afectados indirectamente). En aquella revisión se corrigieron `shell-quote`, `node-forge`, `undici` y `source-map-js`. El seguimiento del **3 de noviembre**, enlazado arriba, resuelve los avisos de `decode-uri-component`/`query-string` y Zod mediante adaptaciones de compatibilidad verificadas, sin cambiar Expo SDK 56.

Fuentes: [corrección de Next](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw), [aviso de deepmerge](https://github.com/advisories/GHSA-gcqx-w48m-w2h4), [aviso de Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). La auditoría describe versiones instaladas; no demuestra que todos los avisos sean explotables en esta aplicación.

Verificación: comprobaciones completas y TypeScript de web, Android y escritorio; carga de 21 secciones web; 38 peticiones reales con BD desechable para lectura, búsqueda, notas, favoritos, subrayados, oración y aislamiento entre cuentas; regresiones de audio y sesión. La revisión no equivale a una garantía de ausencia de errores ni sustituye pruebas de voces, OAuth de Google y permisos en un teléfono físico.


La inicialización de tablas (`lib/once-async.ts`) comparte su registro entre los bundles de rutas del mismo proceso de Next. Antes cada copia del módulo podía repetir las migraciones y competir por bloqueos SQL durante el arranque. `npm run check:database` prueba dos bundles independientes, concurrencia y reintentos. Se retiró también la creación automática del administrador con contraseña fija; esa credencial no estaba presente en la base activa.

### Entrega y comprobaciones finales

- Web publicada en `https://biblia2.dvguzman.com`, conservando el contenedor con Node 24.22.1 corregido. Las dependencias de ejecución se instalaron para musl, igual que la imagen activa. La compilación y las dependencias anteriores se conservaron como respaldo.
- Android 4.5.1 (código 60): APK universal para la descarga web y ARM64 de 47,619,976 bytes enviado a David mediante Jarvis. Se verificaron la firma dvguzman, la alineación de 16 KB y el mismo código JavaScript en ambos APK.
- Escritorio Linux 0.4.1: paquetes Debian, Arch y AppImage publicados. Las cuatro descargas públicas se comprobaron completas mediante SHA-256.
- En navegador: inicio de sesión real, recarga y cierre; notas con respuesta lenta, fallo de guardado y conservación de cambios; navegación de 12 secciones de escritorio y restauración de sesión. En la web pública: lectura, búsqueda y juegos sin errores de JavaScript ni respuestas 5xx durante el recorrido.
- En el APK instalado sobre la versión anterior: lectura de Génesis, búsqueda de Juan 3:16, juego con seis respuestas y continuación tras forzar el cierre. Sin excepciones fatales durante estos flujos. No se probó en un teléfono físico.

Los recibos de publicación y Telegram, informes npm, capturas y resultados de pruebas están en `/root/biblia-audit-20261030/` del servidor `completa`. El desarrollo tenía cambios previos sin confirmar: se conservaron y no se hizo commit ni push de esta revisión.

## Búsqueda y cambio de edición · 15 de diciembre de 2026

**Buscar en la Biblia** permite probar una palabra, un capítulo o una cita
desde los ejemplos. Al cambiar de edición se repite la consulta enviada.
Modificar el texto retira los resultados anteriores. **Leer capítulo** abre
la edición que figura junto al resultado. Los versículos de una referencia
comparten cabecera y se distinguen por sus números al margen.

- [El formulario](../components/search-advanced.tsx) usa la edición autorizada
  predeterminada y comparte [selector](../components/bible-reader/version-selector.tsx)
  y [consulta](../components/bible-reader/verse-search.tsx) con el lector.
  SWR distingue la versión, el texto y la preferencia de edición de los enlaces.
  El buscador del lector descarta la lista anterior durante los 400 ms de
  espera al teclear.
- [GET /api/search](../app/api/search/route.ts) devuelve el capítulo o rango
  completo si reconoce una referencia. Una referencia ausente produce una lista
  vacía. La búsqueda por palabras conserva un máximo de 150 versículos y marca
  `hasMore` cuando hay más. `total` cuenta los elementos devueltos.
- La respuesta indica `bibleId` y `bibleAbbr`. En una URL de pasaje prevalece
  su propia edición. Cambiarla manualmente añade `version=selected` al API para
  usar la edición de `bible`. Se comprueban los permisos de ambas ediciones.

Ejecutar `npm run check:reader-search` con Node 24. Las pruebas usan datos
simulados, incluidas respuestas que llegan en orden inverso. Para comprobar
los datos reales, buscar `Salmos 119` y abrir el 176. Buscar `Juan 3:16`,
cambiar RVR1960 por NTV y abrir **Leer capítulo**. El texto y el nombre
de la edición deben coincidir en ambas pantallas.

## Verificación y navegación del 15 de diciembre de 2026

- El navegador muestra la marca BibliaAPP y utiliza el origen configurado para las imágenes de los enlaces compartidos. El tema de instalación web sigue la paleta del lector.
- El aviso de descarga en Android ocupa una sola fila y se cierra por versión. En iOS se puede leer sin que aparezca un botón de instalación de Android.
- En la raíz, `npm run lint -- --max-warnings 0` revisa los archivos TypeScript de la web, el proxy y la configuración. Las pruebas locales funcionan sin `.env.local`. La verificación del corpus real requiere una copia de las tablas bíblicas y del diccionario, incluida `bible_dictionary_entries`.
- Las listas del lector, notas y estadísticas mantienen una referencia estable durante la carga. El editor obtiene la paleta del tema activo. Los eventos de audio se cancelan al cerrar o cambiar de pasaje y el guardado de partidas usa la hora de la sesión activa.
