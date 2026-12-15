# BibliaAPP Desktop — Documentación

Cliente de escritorio (Tauri v2 + React) para congregaciones. Consume la API REST de BibliaAPP; no accede directamente a MariaDB.

**Versión actual** · [Paquete de escritorio](../package.json) · [Cambios por versión](01-changelog.md)
**Backend por defecto:** `https://biblia2.dvguzman.com`

---

## Índice

| #   | Documento                                                      | Contenido                          |
| --- | -------------------------------------------------------------- | ---------------------------------- |
| —   | [`../README.md`](../README.md)                                 | Inicio rápido                      |
| —   | [`../PLAN.md`](../PLAN.md)                                     | Plan de implementación             |
| 01  | [01-changelog.md](./01-changelog.md)                           | Historial de cambios               |
| 02  | [02-progreso-plan.md](./02-progreso-plan.md)                   | Estado vs. plan                    |
| 03  | [03-desarrollo.md](./03-desarrollo.md)                         | Requisitos, comandos               |
| 04  | [04-arch-linux.md](./04-arch-linux.md)                         | Arch / pacman                      |
| 05  | [05-arquitectura.md](./05-arquitectura.md)                     | Stack, flujos                      |
| 06  | [06-funcionalidades.md](./06-funcionalidades.md)               | Pantallas                          |
| 07  | [07-api-y-offline.md](./07-api-y-offline.md)                   | API, SQLite                        |
| 08  | [08-backend-desktop.md](./08-backend-desktop.md)               | OAuth backend                      |
| 09  | [09-debian-linux.md](./09-debian-linux.md)                     | Debian / `.deb`                    |
| 10  | [10-auto-update.md](./10-auto-update.md)                       | Actualizaciones                    |
| 11  | [11-windows.md](./11-windows.md)                               | Windows / `.msi`                   |
| 12  | [12-paridad-mobile-2026-07.md](./12-paridad-mobile-2026-07.md) | Port de novedades móviles de julio |
| 13  | [13-editor-notas.md](./13-editor-notas.md)                     | Editor, imágenes y autoguardado     |
| 14  | [14-offline-y-release-arch-0.3.3.md](./14-offline-y-release-arch-0.3.3.md) | Auditoría offline y paquete Arch |
| 15  | [15-editor-tiptap-prueba.md](./15-editor-tiptap-prueba.md) | Prueba de concepto del editor con Tiptap |
| 16  | [16-editor-cinta-contextual.md](./16-editor-cinta-contextual.md) | Cinta de opciones contextual tipo Word |
| 17  | [17-editor-pantalla-completa.md](./17-editor-pantalla-completa.md) | Editor a pantalla completa y cinta contraíble |
| 18  | [18-bloques-sin-controles-incrustados.md](./18-bloques-sin-controles-incrustados.md) | Bloques sin barras internas y pestañas contextuales |
| 19  | [19-release-arch-0.3.4.md](./19-release-arch-0.3.4.md) | Paridad de tema DVG, fix de versión mostrada y paquete Arch 0.3.4 |
| 20  | [20-paridad-diseno-lector-audio-y-moderacion-web.md](./20-paridad-diseno-lector-audio-y-moderacion-web.md) | Paridad con diseño web: modo párrafos, capitular, audio Kokoro TTS y moderación UGC |
| 21  | [21-notas-documentos.md](./21-notas-documentos.md) | Mis notas, Tiptap, plantillas, Word y recuperación |

Regla Cursor para agentes: [`.cursor/rules/desktop.mdc`](../../.cursor/rules/desktop.mdc)

---

## Resumen v0.3.5

- **Rediseño editorial del lector bíblico**: Cabecera con versalitas y fleurón ❦, modo párrafos (`layout: "paragraphs"`), capitular en versículo 1, medida de lectura `max-w-[68ch]` y scroll-spy con barra de progreso.
- **Comentarios bíblicos clásicos**: Matthew Henry y Spurgeon plegados bajo los versículos con selector de autores y Markdown seguro.
- **Audio inteligente Kokoro TTS**: Reproductor híbrido con IA neuronal Kokoro (`/api/tts`) y respaldo nativo Web Speech, velocidad graduable y seguimiento visual de lectura.
- **Moderación UGC y Privacidad**: Modal de denuncias, gestión y desbloqueo de usuarios, panel administrativo de resolución de reportes y eliminación permanente de cuenta.
- **Tipografía**: Integración de Geist y Source Serif 4 con eje óptico variable.


---

## Instalación rápida (Arch)

```bash
sudo pacman -U packaging/arch/bibliaapp-desktop-0.3.4-1-x86_64.pkg.tar.zst
```

Debian: [09-debian-linux.md](./09-debian-linux.md)
