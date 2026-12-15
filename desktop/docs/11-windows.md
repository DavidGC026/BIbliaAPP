# 11 — Windows

Empaquetado de BibliaAPP Desktop para **Windows 10/11** (x64).

---

## Requisitos de desarrollo

1. [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (incluido en Windows 11; instalar en Windows 10 si falta)
2. [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) con **Desktop development with C++**
3. Node.js 24 y Rust (`rustup`)

```powershell
npm ci
cd desktop
npm ci
npm run pack:win
```

Artefactos en:

```text
src-tauri\target\release\bundle\msi\BibliaAPP_0.4.3_x64_en-US.msi
src-tauri\target\release\bundle\nsis\BibliaAPP_0.4.3_x64-setup.exe
```

---

## Comandos npm

| Comando             | Descripción                                       |
| ------------------- | ------------------------------------------------- |
| `npm run build:win` | Compila frontend + bundles `.msi` y `.exe` (NSIS) |
| `npm run pack:win`  | Iconos + build Windows                            |
| `npm run tauri dev` | Desarrollo con hot reload                         |

---

## CI (GitHub Actions)

El [flujo de escritorio](../../.github/workflows/desktop-build.yml) ejecuta
las pruebas y compila en `windows-latest`. Al terminar la compilación de
`main`, descargar **desktop-windows** desde la ejecución de GitHub Actions.
El ZIP incluye el instalador MSI y el EXE de NSIS para instalar a mano.

Las etiquetas `desktop-v*` crean un borrador de publicación. La actualización
automática requiere un paquete con firma de Tauri y un manifiesto válido.

---

## OAuth Google en Windows

Mismo flujo **localhost** que Linux:

1. La app abre el navegador predeterminado
2. Google redirige a `http://127.0.0.1:<puerto>/callback?token=…`
3. Windows Firewall puede pedir permiso la primera vez (red local)

---

## Auto-actualización

Configurado en `tauri.conf.json` → endpoint `latest.json`. Plataforma Windows:

```json
"windows-x86_64": {
  "signature": "…",
      "url": "https://…/BibliaAPP_0.4.3_x64-setup.nsis.zip"
}
```

Generar manifest: [`packaging/releases/generate-latest-json.sh`](../packaging/releases/generate-latest-json.sh)

Ver [10-auto-update.md](./10-auto-update.md).

---

## Offline

SQLite, sync de libretas/notas/resaltados/favoritos — misma lógica que Linux. Descarga de biblias en **Biblia → Descargas**.

---

## Solución de problemas

| Problema             | Solución                                                                       |
| -------------------- | ------------------------------------------------------------------------------ |
| `link.exe` not found | Instalar VS Build Tools con C++                                                |
| WebView2 missing     | Instalar [WebView2 Runtime](https://go.microsoft.com/fwlink/p/?LinkId=2124703) |
| Pantalla en blanco   | Ejecutar desde terminal para ver errores; revisar antivirus                    |
| Updater sin firma    | Configurar `TAURI_SIGNING_PRIVATE_KEY` en CI — ver 10-auto-update.md           |
