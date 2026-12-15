# 09 — Debian / Ubuntu

Guía para compilar e instalar BibliaAPP Desktop en **Debian**, **Ubuntu** y derivadas.

---

## 1. Dependencias de compilación

En [GitHub Actions](../../.github/workflows/desktop-build.yml) el trabajo de
Linux usa Ubuntu 24.04 y Node.js 24. Las dos llamadas a APT usan las fuentes
de Ubuntu de la imagen y conservan la verificación de firmas. Los ajustes
se aplican solo a esos comandos. Para comprobarlo, revisar el paso
**Install Linux system deps** y los archivos `desktop-linux` y `pacman-x86_64`
al finalizar la compilación.

```bash
sudo apt update
sudo apt install -y \
  libwebkit2gtk-4.1-dev \
  build-essential \
  curl wget file \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  libxdo-dev \
  nodejs npm \
  rustup
```

Rust (si no lo tienes):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
```

Verifica:

```bash
pkg-config --exists webkit2gtk-4.1 && echo OK
node --version   # 24
```

---

## 2. Desarrollo

```bash
npm ci
cd desktop
npm ci
npm run icons
npm run tauri dev
```

---

## 3. Compilar `.deb`

```bash
npm ci
cd desktop
npm ci
chmod +x packaging/debian/build-deb.sh
./packaging/debian/build-deb.sh
# o: npm run pack:deb
```

Artefacto:

```text
src-tauri/target/release/bundle/deb/BibliaAPP_0.4.3_amd64.deb
```

(ruta exacta puede variar según versión de Tauri)

---

## 4. Instalar

```bash
sudo dpkg -i src-tauri/target/release/bundle/deb/*.deb
sudo apt -f install   # dependencias faltantes
```

Ejecutar: `bibliaapp-desktop` desde el menú de aplicaciones o terminal.

---

## 5. Arch vs Debian

| Formato             | Comando              | Uso                          |
| ------------------- | -------------------- | ---------------------------- |
| Arch `.pkg.tar.zst` | `npm run pack:arch`  | pacman -U                    |
| Debian `.deb`       | `npm run pack:deb`   | dpkg -i                      |
| AppImage            | `npm run build:arch` | portable en cualquier distro |

---

## 6. Windows

GitHub Actions también genera MSI y EXE en Windows x64.
Ver [Windows](11-windows.md) para los requisitos y las pruebas.
