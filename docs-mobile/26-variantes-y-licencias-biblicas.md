# Variantes y licencias bíblicas en la app móvil

Fecha de implementación: 15 de julio de 2026.

Este documento registra los cambios ya implementados dentro de `mobile/`. Los requisitos todavía pendientes para tiendas y el plan futuro de API.Bible permanecen en `mobile/docs-faltantes/`.

## APK distribuido desde la web

El APK directo firmado usa el catálogo interno y mantiene la identidad ya instalada `com.bibliaapp.mobile`. La combinación explícita `BIBLIA_DVG_APK=1`, `APP_VARIANT=internal` y `EXPO_PUBLIC_APP_VARIANT=internal` conserva los esquemas `bibliaapp` y `bibliaapp-internal`. Para esta distribución ejecutar `npm run check:native:dvg` antes de `npm run build:android:dvg`. Los perfiles habituales de Expo siguen separados.

## Variantes Expo

Se agregó `mobile/app.config.ts` para generar dos aplicaciones desde el mismo código:

| Variante | Nombre | Identificador | Esquema OAuth |
|---|---|---|---|
| `internal` | BibliaAPP Interna | `com.bibliaapp.mobile.internal` | `bibliaapp-internal` |
| `public` | BibliaAPP | `com.bibliaapp.mobile` | `bibliaapp` |

La variante predeterminada en desarrollo es `internal`. `mobile/eas.json` contiene perfiles `development`, `preview` e `internal` para el equipo, y `production` para tiendas.

El perfil público define:

```text
APP_VARIANT=public
EXPO_PUBLIC_APP_VARIANT=public
EXPO_PUBLIC_COMMUNITY_ENABLED=false
```

`app.config.ts` impide generar un build público si faltan:

```text
EXPO_PUBLIC_API_URL
EXPO_PUBLIC_PRIVACY_URL
EXPO_PUBLIC_SUPPORT_URL
EXPO_PUBLIC_ACCOUNT_DELETION_URL
```

## Funciones visibles por variante

- Comunidad y grupos permanecen habilitados para el equipo.
- Las pestañas Comunidad y Grupos se ocultan en el build público mientras no exista moderación completa.
- Google OAuth continúa disponible en Android y en la variante interna.
- Google OAuth se oculta en iOS público mientras no se implemente Sign in with Apple; correo y contraseña siguen disponibles.
- Los callbacks OAuth utilizan el esquema correspondiente a cada variante para permitir que ambas aplicaciones se instalen juntas.

## Permisos Android

Se retiraron los permisos explícitos amplios de almacenamiento y se configuraron bloqueos para:

```text
READ_EXTERNAL_STORAGE
WRITE_EXTERNAL_STORAGE
READ_MEDIA_VISUAL_USER_SELECTED
READ_MEDIA_IMAGES
READ_MEDIA_VIDEO
READ_MEDIA_AUDIO
```

`expo-media-library` quedó sin permisos granulares de lectura. El selector del sistema se utiliza para elegir imágenes y la aplicación solicita únicamente lo necesario al guardar una imagen.

El manifest final del AAB todavía debe inspeccionarse antes de publicar.

## Catálogo y capacidades

`BibleVersion` ahora puede recibir:

```text
license
copyright
attribution
sourceUrl
catalogScope
canRead
canDownload
canCopy
canShare
canCreateImages
canUseAudio
cacheMaxAgeDays
```

El lector móvil utiliza esas capacidades para bloquear copiar, compartir y crear imágenes cuando la traducción no lo permite. La pantalla de descargas muestra `Disponible solo en línea` cuando `canDownload` no es verdadero.

El catálogo ya no depende de que la Biblia pública tenga el ID `149`: utiliza `defaultBibleId` entregado por el backend y, si no está disponible, la primera traducción autorizada.

## SQLite y revocación

La tabla local `bibles` incorpora `capabilities_json`. La migración se ejecuta durante la inicialización y conserva instalaciones existentes.

Reglas implementadas:

- una descarga nueva requiere `canDownload === true`;
- los capítulos consultados en línea solo se guardan localmente cuando la Biblia permite caché/descarga;
- al recibir el catálogo válido, se retiran las copias completas y los capítulos sueltos cuando la edición deja de autorizar descargas. Se conservan los datos personales y se oculta el texto de los favoritos en esa versión al trabajar sin conexión.
- las reparaciones de [versículos con varias partes](./19-descargas-offline.md) comprueban el permiso local y el permiso del servidor. Una caída de la consulta de licencias conserva la copia anterior.
- el endpoint masivo no cae al flujo capítulo por capítulo cuando responde `403`.

Esto reduce el riesgo de conservar traducciones revocadas, pero no garantiza todavía una retirada contractual en dispositivos que permanezcan desconectados. API.Bible requerirá expiración local obligatoria antes de habilitar sus traducciones.

## Pantalla legal

Se agregó `mobile/app/legal.tsx` y una entrada visible desde Perfil, incluso para invitados. La pantalla contiene:

- descripción de BibliaAPP como aplicación cristiana sin fines de lucro;
- enlaces configurables de privacidad, términos, soporte, eliminación de cuenta y normas comunitarias;
- nombre, abreviatura, copyright, atribución, licencia y fuente de cada Biblia disponible.

En cuentas autenticadas, Perfil muestra además el enlace configurado para iniciar la eliminación de cuenta. La eliminación efectiva de datos sigue siendo un pendiente del backend.

### Aceptación legal en login

La pantalla de login (`mobile/app/login.tsx`) muestra la leyenda «Al iniciar sesión o crear una cuenta aceptas los términos y condiciones y el aviso de privacidad», con enlaces que abren `LEGAL_URLS.terms` y `LEGAL_URLS.privacy` (o la pantalla `/legal` como respaldo si no están configuradas). Aplica también al flujo de Google, que puede crear cuentas nuevas.

Las páginas web públicas correspondientes viven en `/terminos` y `/privacidad` del backend; ver [`docs/legal-terminos-privacidad.md`](../docs/legal-terminos-privacidad.md). El registro web exige un checkbox de aceptación y el endpoint `POST /api/auth/register` rechaza registros sin `acceptTerms: true` — cualquier registro futuro en móvil deberá enviar ese campo.

## Validación realizada

- TypeScript móvil sin errores.
- Expo Doctor: 21/21 comprobaciones.
- Configuración Expo resuelta correctamente para variantes `internal` y `public`.
- `git diff --check` sin errores.

## Relación con backend y pendientes

Los cambios de catálogo, permisos, endpoints y web están documentados en [`docs/control-acceso-biblias-y-variantes-web.md`](../docs/control-acceso-biblias-y-variantes-web.md).

API.Bible todavía no está integrado. Su arquitectura y condiciones de implementación están en [`mobile/docs-faltantes/07-integracion-api-bible.md`](../mobile/docs-faltantes/07-integracion-api-bible.md).
