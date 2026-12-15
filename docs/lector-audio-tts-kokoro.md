# Lectura en voz alta con Kokoro y voces del dispositivo

## Resumen
El lector reproduce un versículo cada vez. Puede usar las voces de Kokoro o la síntesis disponible en el navegador y en el sistema operativo.

---

## 1. Arquitectura y Servidor Kokoro TTS

- **Contenedor Docker**: `ghcr.io/remsky/kokoro-fastapi-cpu:latest` corriendo en el puerto interno `8880` (`http://127.0.0.1:8880`).
- **Endpoint Servidor**: `POST /v1/audio/speech` con formato de respuesta MP3.
- **Voces neuronales en español soportadas**:
  - `em_alex`: Alex — Voz masculina natural y cálida en español.
  - `ef_dora`: Dora — Voz femenina expresiva en español.
  - `em_santa`: Santa — Voz masculina profunda en español.

---

## 2. Pasarela API en Next.js (`app/api/tts/route.ts`)

- **Descubrimiento de voces**: `GET /api/tts?info=voices` consulta la salud del servidor Kokoro y devuelve la lista de voces disponibles.
- **Streaming de audio**: `GET /api/tts?text=...&voice=...&speed=...` limpia el texto bíblico (remueve números Strong y referencias de concordancia) y transmite el audio generado en formato `audio/mpeg` con encabezados de caché `Cache-Control`.

---

## 3. Componente Reproductor Híbrido (`components/bible-reader/audio-player.tsx`)

- **Doble motor de audio**:
  1. **Motor Kokoro (IA)**: Utiliza elementos HTML5 `Audio()` con cancelación explícita al cambiar de pasaje, voz o velocidad.
  2. **Motor Navegador (`window.speechSynthesis`)**: Si Kokoro no responde o se navega sin conexión, conmuta transparentemente a las voces locales del sistema.
- **Controles de Reproducción**:
  - Reproducir / Pausar / Detener.
  - Salto manual al versículo anterior o siguiente.
  - Control de velocidad: `0.75x`, `1.0x`, `1.25x`, `1.5x`, `2.0x`.
  - Selector de voces (Kokoro IA vs Navegador).
  - Silenciar (*Mute*).

---

## 4. Sincronización Visual en el Lector (`components/bible-reader/verse-text.tsx`)

- Durante la lectura, el versículo activo recibe `isSpeaking={true}`.
- Aplica un estilo interactivo suave: `ring-2 ring-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15 shadow-sm scale-[1.01]` para que el usuario pueda seguir el texto con la vista al compás de la voz.
- Admite lectura del capítulo completo o de la selección activa mediante el botón *"Escuchar"* en la barra de herramientas flotante (`components/bible-reader/reader-toolbar.tsx`).

## Control compartido y cancelación — 2026-10-30

Web y escritorio usan `lib/use-bible-audio.ts`; `desktop/scripts/sync_shared.cjs --audio-only` genera la copia del cliente Tauri conservando su interfaz visual. Los componentes solo presentan los controles y aportan las funciones de consulta de voces y URL del audio.

- El fallo de Kokoro cambia el motor efectivo a la voz del sistema; Pausar y Reanudar controlan esa voz.
- Cambiar de voz, velocidad o motor toma el valor nuevo desde el primer versículo. Silenciar también funciona con SpeechSynthesis.
- Saltar durante una pausa reanuda el versículo seleccionado.
- Cerrar, detener o cambiar de capítulo cancela medios y eventos pendientes. Un error o finalización atrasados no reinician la lectura.
- Sin motor disponible se muestra un error y se sale del estado de reproducción.

## Espera, reintentos y controles del 15 de diciembre de 2026

`lib/kokoro.ts` comparte las consultas simultáneas al mismo motor. La sonda espera 3.5 segundos por dirección y conserva el resultado positivo 30 segundos y el fallo 2 segundos. La generación admite ocho solicitudes distintas activas y espera hasta 30 segundos. Un mismo texto, voz y velocidad comparten la petición mientras esté en curso.

La ruta rechaza con 400 la entrada vacía, una voz desconocida o un texto de más de 2,000 caracteres tras la limpieza. Si el servicio está ocupado o falla, responde con 503 y `Retry-After`. `GET /api/health?audio=1` permite comprobar el motor. Para verificar la síntesis también se necesita reproducir un MP3 real.

Web y escritorio esperan 10 segundos antes de intentar una voz instalada. Cuando el navegador declara la API de voz pero carece de voces, esperan hasta 35 segundos para recibir el MP3. Ante un fallo de ambos motores se conserva la posición para reintentar. El panel muestra el versículo, el avance y el estado de carga. La barra de selección comparte su posición sin cubrir los botones. En Android se pueden consultar los detalles en [Audio en el lector](../docs-mobile/41-audio-oracion-amigos-qr-discipulado.md).

Ejecutar `npm run check:audio` en la raíz y `node scripts/sync_shared.cjs --audio-only` en escritorio si se modifica el control compartido.
