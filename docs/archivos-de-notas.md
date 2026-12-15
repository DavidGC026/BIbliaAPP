# Documentos de Word en Notas

Elige un documento `.docx` sin contraseña y conserva el original para revisar el resultado. La conversión se hace en el navegador o en el WebView. Las notas siguen guardándose como HTML del [editor Tiptap](editor-tiptap-web.md).

| Cliente | Abrir un documento | Obtener una copia de la nota |
| --- | --- | --- |
| Web | En Notas, pulsa **Importar** y selecciona un archivo. El contenido se usa en una nota nueva. | Menú de la nota → **Exportar a Word**. |
| Escritorio | Elige la libreta de destino y pulsa **Importar Word**. Se abre una nota nueva. | Menú de la nota → **Exportar Word (.docx)**. |
| Móvil | En una nota, pulsa **Insertar → Word**. El contenido se añade al final, aunque hubiera texto seleccionado. | Menú de la nota → **Exportar a Word (.docx)**. El sistema abre las opciones para compartir. |

El nombre del archivo y el título dentro de sus páginas pueden ser diferentes. Al importar, el título visible de Word se conserva como encabezado. Al exportar, si el primer encabezado de nivel 1 ya coincide con el título de la nota, aparece una sola vez.

## Qué se conserva

- El texto, los párrafos, los saltos de línea, los títulos de nivel 1 a 6, las citas, los separadores y los bloques de código.
- Negrita, cursiva, subrayado, tachado, color, resaltado, familia y tamaño de letra, alineación e interlineado proporcional. Se usa el interlineado del párrafo o el primero de sus fragmentos. Las fuentes deben estar disponibles en el dispositivo.
- Lista numerada, viñetas y anidación hasta nueve niveles. Las tareas usan casillas de Word con un símbolo visible en lectores que ignoran el control. Al importar, una línea que comienza con ☐, ☑ o ☒ se transforma en una tarea.
- Tablas de hasta 63 columnas, encabezados de fila y celdas combinadas. Se recalculan los anchos. En tablas complejas puede cambiar la distribución.
- Los versículos y entradas del diccionario conservan texto, referencia o código Strong y formato básico. Los estilos de párrafo `BibliaVerse` y `BibliaStrong` permiten reconocer los bloques al volver a importar. Si se cambia ese estilo en Word, el texto regresa como un párrafo normal.
- Vínculos HTTP, HTTPS y direcciones sencillas de correo. Si no se acepta una dirección, se conserva el texto visible.
- Imágenes PNG y JPEG incrustadas. Las imágenes entre palabras se desplazan al final del párrafo, las de fondo pasan al flujo del texto y los bloques importados se centran. Se usa la descripción cuando una imagen no está disponible o excede los límites.

El documento exportado usa tamaño carta y márgenes de una pulgada. Al importar se toma el cuerpo del documento. La paginación, las columnas de página, el diseño exacto, las fuentes incorporadas, los encabezados y pies de página, las notas al pie, los comentarios, las fórmulas y los objetos incrustados quedan fuera de la conversión. Se conserva el texto visible compatible de los campos y revisiones. Se descarta el texto marcado como eliminado. Las listas con letras o números romanos pueden pasar a decimal.

## Archivos, red y límites

El importador abre solo el archivo elegido. Lee las partes necesarias del ZIP en memoria, rechaza macros de VBA y declaraciones de entidades XML, escapa el texto y construye las etiquetas del editor a partir de los datos admitidos. No sigue enlaces ni descarga imágenes externas. El archivo original permanece en el dispositivo. Tras convertir, el cliente aplica su flujo normal de guardado y sincronización. En la web las imágenes aceptadas pasan por la subida de imágenes de la nota.

Para exportar se pueden leer imágenes de la propia aplicación en `/uploads/`, solo si coinciden protocolo, dominio y puerto de la página y hay sesión. Las redirecciones se rechazan. Los WebP de esa ruta se convierten a PNG si el navegador puede decodificarlos. La exportación sin red o desde un WebView de otro origen puede dejar descripciones en lugar de las imágenes alojadas en el servidor.

| Límite | Cantidad |
| --- | --- |
| Archivo de entrada | 12 MiB |
| Contenido del ZIP | 512 entradas y 24 MiB acumulados como máximo |
| XML procesado | 6 MiB por parte, hasta 64 niveles de anidación |
| HTML importado | 4 MiB |
| Imágenes importadas | 32 como máximo y 1 MiB en total antes de codificar en base64 |
| Imágenes exportadas | Primeras 32, hasta 4 MiB cada una y 8 MiB en total |
| Dimensiones de imagen | Hasta 12 megapíxeles por imagen |

El importador rechaza archivos `.doc`, `.docm`, protegidos con contraseña, dañados o sin contenido compatible. Si el archivo excede los límites, dividirlo o comprimir las imágenes en el procesador de textos antes de volver a importarlo.

## Implementación y pruebas

La API pública está en [lib/note-files/index.ts](../lib/note-files/index.ts). Se necesita un entorno con DOM, `File` y `Blob`. La biblioteca devuelve avisos por las simplificaciones detectadas y rechaza la promesa ante un error que impida completar la operación.

```ts
const { importDocx, exportDocx } = await import("@/lib/note-files")
const { html, warnings: alAbrir } = await importDocx(file)
const { blob, warnings: alGuardar } = await exportDocx(title, editor.getHTML())
```

- `export-docx.ts` y `package.ts` producen WordprocessingML con estilos, numeración, relaciones y archivos multimedia dentro del paquete OOXML. `fflate` gestiona el ZIP.
- `read-package.ts` comprueba y abre las partes compatibles. `import-docx.ts` construye el HTML. `lists.ts`, `tables.ts`, `images.ts` y `word.ts` aíslan las conversiones y validaciones compartidas.
- La web integra el módulo en `components/notes/note-transfer.ts`. Escritorio lo importa desde la raíz. El móvil mantiene una copia generada con `node scripts/sync_notes.cjs` y `npm run build:editor`, ambos desde `mobile/`. Ver [guía del WebView](../docs-mobile/33-editor-tiptap-y-cinta.md).

Ejecuta `npm run check:docx` en la raíz. También forma parte de `npm run check:notes`. Las pruebas cubren el contenido del paquete, un documento construido independientemente del exportador, el esquema real de Tiptap, imágenes, estilos, tablas, tareas, vínculos, XML no admitido y límites.

Para probar la interoperabilidad, crea una nota de estudio con dos tareas en estados distintos, un versículo, una tabla con celdas combinadas y una foto. Exporta el archivo, ábrelo en un procesador de textos, modifica una frase, guarda e importa la nueva versión. Comprueba el cambio y que la nota original siga intacta. En móvil, usa una nota vacía para esta prueba.
