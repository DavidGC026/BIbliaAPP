const fs = require("node:fs")
const path = require("node:path")

// El árbol consolidado tiene el logo de la web. El cliente conserva también
// su propia copia para poder empaquetarse por separado.
const root = path.resolve(__dirname, "..")
const appIcon = path.join(root, "app-icon.png")
const sharedIcon = path.resolve(root, "../public/logo.png")
if (fs.existsSync(sharedIcon)) fs.copyFileSync(sharedIcon, appIcon)
if (!fs.existsSync(appIcon)) throw new Error("Falta app-icon.png y tampoco se encontró el logo compartido.")
fs.mkdirSync(path.join(root, "public"), { recursive: true })
fs.copyFileSync(appIcon, path.join(root, "public/logo.png"))
