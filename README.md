# BibliaAPP

Aplicación web para lectura bíblica, estudio en comunidad, grupos, oración, calendario de eventos y discipulado. Pensada para congregaciones, células y ministerios cristianos.

**Producción:** https://biblia2.dvguzman.com

## Entrega del 15 de diciembre de 2026

La web, Android 4.6.0 y escritorio 0.5.0 incorporan [Notas para el día a día](docs/notas-documentos.md). Puedes escribir desde cero, elegir una plantilla, buscar entre libretas, marcar tareas o intercambiar documentos de Word. El historial de la web permite recuperar una versión en otra nota.

Las tres aplicaciones presentan cada referencia una sola vez, con el texto completo. Quien tenga una edición descargada solo necesita abrir la aplicación actualizada con conexión para que se verifiquen los pasajes divididos. Las notas, marcas y descargas se conservan.

- [Integridad de los versículos y reparación de copias](docs/integridad-versiculos.md)
- [Búsqueda, enlaces y lectura](docs/diseno-lector-biblico.md)
- [Guardado y recuperación de notas](docs/notas-web-paridad-movil.md)
- [Reproducción y voces disponibles](docs/lector-audio-tts-kokoro.md)
- [Publicación y comprobaciones](#actualizar-producción)

## Stack

| Capa | Tecnología |
|------|------------|
| Frontend / API | Next.js 16, React 19, Tailwind CSS 4 |
| Base de datos | MariaDB 11 (`mysql2`) |
| Autenticación | Tokens propios (AES) + sesión en cookie |
| Tiempo real | Server-Sent Events (notificaciones) |
| Despliegue | Docker (`biblia2-app`, puerto **3003**) |

## Estructura del proyecto

```text
app/              # Páginas y API routes (Next.js App Router)
components/       # UI (lector, grupos, feed, calendario, etc.)
lib/              # Lógica de negocio, MySQL, auth, grupos, oración…
mobile/           # App React Native (Expo)
docs-mobile/      # Documentación del cliente móvil
public/           # Estáticos y uploads
docs/             # Documentación local web (no se sube a Git; ver .gitignore)
```

Documentación local útil (en `docs/`, solo en tu servidor):

| Archivo | Contenido |
|---------|-----------|
| `docs/comandos-servidor.md` | **Estado, levantar, reiniciar y parar el stack** |
| `docs/actualizar-despliegue.md` | **Cómo actualizar código y reiniciar el contenedor** |
| `docs/funcionalidades-iglesias.md` | Funcionalidades para iglesias (grupos, oración, calendario…) |
| `docs/infra-privada.md` | Credenciales, `docker run` completo, Adminer (privado) |

## Desarrollo local

Para desarrollar se usa Node.js 24 y una instancia de MariaDB de pruebas.

```bash
npm ci
```

Crea `.env.local` en la raíz (está en `.gitignore`):

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=biblia_user
MYSQL_PASSWORD=<contraseña>
MYSQL_DATABASE=bibliadb
APP_URL=http://localhost:3000
```

Arranca en modo desarrollo:

```bash
npm run dev
```

Abre http://localhost:3000. Los cambios se recargan solos (hot reload).

## Actualizar producción

Primero ejecutar `npm run lint`, `npm run check` y `npm run build`. Preparar la compilación y las dependencias de producción con la versión de Node y la plataforma adecuadas. El contenedor web arranca con `next start` y usa la compilación existente. Respaldar las fuentes y las carpetas `.next` y `node_modules` antes del cambio.

Al activar la entrega, comprobar `/api/health`, `/api/health?audio=1`, `/api/mobile-release`, los enlaces de lectura y las descargas. Probar la edición de notas y la sincronización con una base independiente. La guía de operación del servidor se mantiene en su copia de trabajo.

## Scripts npm

| Comando | Uso |
|---------|-----|
| `npm run dev` | Desarrollo local con hot reload |
| `npm run build` | Compilar para producción |
| `npm run start` | Servir build (puerto 3000 por defecto; en Docker usa `-p 3003`) |
| `npm run lint` | ESLint para fuentes web y reglas de React |
| `npm run check` | Pruebas web y comprobaciones de los clientes presentes en el árbol |
| `npm run check:verses` | Compara lectura, caché, búsqueda y reparación de copias |

## App móvil (React Native / Expo)

La carpeta `mobile/` contiene la app Android (y iOS) con **Expo Router**, conectada a la misma API del backend Next.js.

[Documentación de Android](docs-mobile/README.md) · [Descargar el APK universal](https://biblia2.dvguzman.com/api/mobile-release/download) · [Guía de compilación](docs-mobile/13-build-apk-release.md)

```bash
npm ci
cd mobile
npm ci
npm run android   # emulador o dispositivo Android con Expo Go / dev build
npm run start     # menú de desarrollo Expo
```

Por defecto usa la API de producción (`https://biblia2.dvguzman.com`). Para apuntar a tu servidor local:

```bash
EXPO_PUBLIC_API_URL=http://192.168.x.x:3000 npm run start
```

En la copia unificada se comparte la carpeta `assets/`. Si usas el repositorio Android separado, clónalo como `mobile/` dentro del proyecto web y conserva los enlaces simbólicos.

## Base de datos

No hay migraciones formales (Prisma, etc.). Las tablas se crean o amplían con funciones `ensure*Tables()` en `lib/` la primera vez que la app las necesita.

MariaDB corre en el contenedor `biblia-mariadb` (directorio aparte en el servidor: `/home/david/biblia-mariadb`).

## Funcionalidades principales

- Lector bíblico con notas, resaltados y planes de lectura
- Comunidad: feed, perfiles, seguidores
- **Grupos** con invitación por QR / enlace (`?joinGroup=CODIGO`)
- **Oración intercesora** con visibilidad por grupo
- **Anuncios oficiales** (admin / pastores)
- **Calendario de eventos** con RSVP
- **Discipulado** uno a uno
- **Juegos bíblicos**: completa y ordena versículos, memoria, Wordle, ¿Quién soy? y Verdadero o falso, con retos diarios y repaso (web, Android y escritorio)

Detalle en `docs/funcionalidades-iglesias.md`.

## Juegos bíblicos

La web abre los juegos en `/?section=games`, desde el menú **Juegos**. En móvil
están en **Inicio → Acciones rápidas** (personalizables) y **Perfil → Juegos bíblicos**,
también para visitantes.

- **Completa el versículo**: cinco pasajes por partida, con cuatro o seis opciones o
  respuesta escrita. La API `/api/games/verses?bible=ID` consulta las referencias
  publicadas (30 iniciales) y conserva el texto de la traducción elegida.
- **Memoria bíblica**: 4, 6 u 8 pares, con referencias para repasar cada historia.
  Las tarjetas que no coinciden se cierran automáticamente después de 1,5 segundos.
- **Wordle bíblico**: 50 palabras, seis intentos, pistas y letras reveladas a cambio de puntos.
  La corrección cuenta las letras repetidas y distingue Ñ de N; ignora tildes.
  Permite filtrar por 4–7 letras y categoría; cada combinación recorre su banco
  antes de repetir una palabra.
- **Ordena el versículo**: reconstruye tres pasajes tocando sus palabras;
  puedes retirar fichas o consultar la respuesta para repasarla después.
- **¿Quién soy?**: identifica al personaje de una historia entre cuatro o seis
  respuestas; cada corrección incluye su referencia bíblica.
- **Verdadero o falso**: cinco afirmaciones sobre personajes e historias,
  con explicación al responder.

El **reto diario** comparte su contenido entre las tres versiones y cambia a medianoche
de Ciudad de México. Cada juego puntúa una vez por fecha y cuenta.
**Repasar mis errores** conserva las palabras y referencias falladas y programa
su práctica en 1, 3 y 7 días. Los administradores pueden agregar y corregir
palabras, parejas y pasajes desde **Administrar contenido**, con vista previa.

Los puntos, repasos, ciclos y partidas se sincronizan por cuenta entre las tres versiones,
con una copia local y cambios pendientes para reconectar. Los visitantes conservan
un historial local. La actualización importa los resultados anteriores.

**Continuar** recupera hasta doce partidas guardadas durante siete días.
**Personalizar práctica** permite elegir filtros y dificultad automática o manual
para versículos y cuatro o seis opciones para completar y ¿Quién soy?. El reto
diario mantiene cuatro opciones. **Mi semana** muestra actividad, aciertos y temas para reforzar
de los últimos siete días; el detalle comienza con la versión 4.4.0.
Memoria, Wordle y los dos cuestionarios usan el catálogo publicado y guardan una copia local; incluyen
contenido inicial para jugar sin conexión. Completar y ordenar versículos
requieren conexión. No se guardan traducciones completas en el historial de juegos.

Las reglas, contenidos y hooks de `lib/games/` son la fuente común. Como móvil
tiene su propio repositorio, `npm run sync:games` desde `mobile/` actualiza su
copia; `node scripts/sync_games.cjs --check` verifica que coincide. Cada cliente
ejecuta `npm run check:games` (incluido también en `npm run check`).

Para ampliar el contenido o cambiar las opciones de juego, consulta
[Cómo ampliar los juegos bíblicos](docs/juegos-biblicos.md) y la
[bitácora de cambios](docs/juegos-cambios.md).

## Origen del proyecto

Iniciado con [v0](https://v0.app); el desarrollo continúa en este repositorio.
