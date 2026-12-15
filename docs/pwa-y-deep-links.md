# PWA y Enlaces Profundos de Pasajes (OpenGraph)

## Resumen
Configuración de la aplicación web progresiva (PWA) y generación dinámica de metadatos OpenGraph para compartir pasajes bíblicos en mensajería instantánea y redes sociales.

---

## 1. Manifiesto PWA (`app/manifest.ts`)

- Genera automáticamente `/manifest.webmanifest` conforme a la especificación W3C PWA:
  - `name`: "BibliaAPP - Estudio Bíblico y Comunidad"
  - `short_name`: "BibliaAPP"
  - `display`: "standalone"
  - `theme_color`: "#10b981"
  - `background_color`: "#0f172a"
  - Íconos adaptables (*maskable* y *any*) de 192x192 y 512x512 píxeles.
- Permite que los usuarios instalen la aplicación en la pantalla de inicio de Android, iOS, Windows y macOS sin necesidad de tiendas externas.

---

## 2. Enlaces de lectura

[Juan 3:16 en RVR1960](https://biblia2.dvguzman.com/es/bible/149/JHN.3.16.RVR1960)
usa el identificador de edición y el código USFM del libro. También se admiten
capítulos (`PSA.119`), rangos (`JHN.3.16-18`) y selecciones discontinuas
(`JHN.3.16,18-20`). El identificador numérico de la ruta decide la edición.

La [página del pasaje](../app/es/bible/[version]/[passage]/page.tsx) genera los
metadatos usando `getVerses` en la edición solicitada y el primer versículo de la
selección. La vista previa exige permiso público de lectura y de compartir. Si
faltan permisos o texto se devuelve el título genérico de la aplicación.

[El enrutador](../app/page.tsx) espera a resolver la sesión antes de montar el
lector. Aplica el enlace al montar y conserva `section=reading` y los parámetros
ajenos al pasaje después de consumirlo. El lector espera al catálogo autorizado,
al libro y al capítulo. Una vez compuesto el texto, centra el primer versículo y
selecciona solo números presentes. Si falta la versión, anuncia el cambio a la
predeterminada. Las visitas sin sesión no registran actividad.

### Verificación del 15 de diciembre de 2026

1. Abrir el enlace en una pestaña privada a 1366 × 850 y a 375 px de ancho con
   la respuesta de capítulos retrasada. Comprobar que Juan 3:16 queda dentro
   del área visible y seleccionado con la edición RVR1960.
2. Esperar más de cinco segundos. La consola debe estar libre de errores de
   hidratación. En la red no debe haber solicitudes con `bible=0` ni envíos
   a `/api/activity` como visitante.
3. Abrir `/?bible=127&book=43&chapter=3&verse=16,18-20`. Deben quedar
   seleccionados 16, 18, 19 y 20, sin incluir el 17. Navegar a otra sección,
   recargar y comprobar que el enlace anterior no vuelva a abrirse.
