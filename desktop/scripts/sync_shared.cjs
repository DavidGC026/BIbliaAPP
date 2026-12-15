const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const destination = path.join(root, "desktop/src");
function writeChanged(file, content) {
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === content) return;
  fs.writeFileSync(file, content);
}

function syncOfflineFile(name) {
  const source = fs
    .readFileSync(path.join(root, "mobile/lib", name), "utf8")
    .replaceAll("@/lib/db", "@/lib/offline/db")
    .replace("from 'react-native'", "from '@/lib/offline/downloadRuntime'")
    .replace("Perfil → Descargas", "Descargas")
    .replace(
      "api.getInterlinear(passage)",
      "api.getInterlinear({ book: passage.bookId, chapter: passage.chapter })",
    )
    .replace(
      "api.getCommentaries(passage)",
      'api.getCommentaries({ book: passage.bookId, chapter: passage.chapter, bible: passage.bibleId, lang: "es" })',
    );
  const file = path.join(destination, "lib", name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeChanged(
    file,
    "// Adaptado con npm run sync:shared; fuente: mobile/lib/" +
      name +
      "\n" +
      source,
  );
}

const bibleFiles = ["bibleUrl.ts", "useBibleSearch.ts", "useRepairedVerses.ts", "offline/verseUpdates.ts", "verseFragments.ts", "offline/bibleStore.ts", "offline/verseRepair.ts"];
if (process.argv.includes("--bible-only")) {
  bibleFiles.forEach(syncOfflineFile);
  process.exit(0);
}

writeChanged(path.join(destination, "lib/use-bible-audio.ts"),
  "// Compartido con lib/use-bible-audio.ts mediante npm run sync:shared.\n" +
  fs.readFileSync(path.join(root, "lib/use-bible-audio.ts"), "utf8"));
if (process.argv.includes("--audio-only")) process.exit(0);

const sessionController = fs.readFileSync(path.join(root, "mobile/lib/sessionController.ts"), "utf8");
writeChanged(path.join(destination, "lib/sessionController.ts"),
  "// Compartido con mobile/lib/sessionController.ts mediante npm run sync:shared.\n" + sessionController);
if (process.argv.includes("--auth-only")) process.exit(0);

// La lógica de juegos se importa directamente de lib/games. Solo se adapta
// su presentación a Vite y a los controles del cliente de escritorio.
for (const name of fs.readdirSync(path.join(root, "components/games"))) {
  if (!name.endsWith(".tsx")) continue;
  let source = fs
    .readFileSync(path.join(root, "components/games", name), "utf8")
    .replace('"use client"\n\n', "")
    .replaceAll("@/components/ui/button", "@/components/ui/Button")
    .replaceAll("@/components/ui/input", "@/components/ui/Input")
    .replace(
      'import { AppIcon } from "@/components/ui/app-icon"',
      'import { Icon as AppIcon } from "@/components/ui/Icon"',
    )
    .replace(
      'import dynamic from "next/dynamic"',
      'import { lazy, Suspense } from "react"',
    )
    .replace(
      'const ContentEditor = dynamic(() => import("./content-editor").then(module => module.ContentEditor))',
      'const ContentEditor = lazy(() => import("./content-editor").then(module => ({ default: module.ContentEditor })))',
    )
    .replace(
      "<ContentEditor />",
      '<Suspense fallback={<p role="status">Cargando editor…</p>}><ContentEditor /></Suspense>',
    )
    .replaceAll("web y móvil", "web, móvil y escritorio")
    .replace("este navegador", "este dispositivo");
  const file = path.join(destination, "components/games", name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeChanged(
    file,
    "// Adaptado con npm run sync:shared; fuente: components/games/" +
      name +
      "\n" +
      source,
  );
}
console.log(
  "Presentación de juegos sincronizada; reglas y progreso usan la fuente común.",
);

if (process.argv.includes("--games-only")) process.exit(0);

const offlineFiles = [
  ...bibleFiles,
  "offline/studyStore.ts",
  "offline/downloadCheckpoint.ts",
  "offline/chapterConnectionsQuery.ts",
  "offline/chapterStudyStore.ts",
  "offline/chapterStudyDownload.ts",
  "offlineDownloadManager.ts",
  "study.ts",
  "commentaryText.ts",
  "studyPresentation.ts",
  "studyRepository.ts",
  "groupInvite.ts",
];
offlineFiles.forEach(syncOfflineFile);
console.log(
  "Descargas y estudio sincronizados con el almacenamiento transaccional de Tauri.",
);

const chapterStudyHook = fs
  .readFileSync(path.join(root, "mobile/hooks/useChapterStudy.ts"), "utf8")
  .replace(
    "import { useNetwork } from '@/context/NetworkContext';",
    "import { useAuth } from '@/context/AuthContext';",
  )
  .replace(
    "const { isOnline } = useNetwork();",
    "const { isOffline } = useAuth();\n  const isOnline = !isOffline;",
  );
writeChanged(
  path.join(destination, "hooks/useChapterStudy.ts"),
  "// Adaptado con npm run sync:shared; fuente: mobile/hooks/useChapterStudy.ts\n" +
    chapterStudyHook,
);

// La misma prueba de interrupciones ejercita ahora el puente JS → SQLite de
// desktop. Solo sustituye las APIs del host; los almacenes y la cola son reales.
const downloadTest = fs
  .readFileSync(
    path.join(root, "mobile/scripts/test_offline_downloads.cjs"),
    "utf8",
  )
  .replaceAll("'./lib/", "'./src/lib/")
  .replace("'./src/lib/db'", "'./src/lib/offline/db'")
  .replace(
    "const bundle = path.join(temporary, 'downloads.cjs');",
    "const bundle = path.join(temporary, 'downloads.cjs');\n  const tauri = path.join(temporary, 'tauri.cjs');",
  )
  .replace(
    "    exports.openDatabaseAsync = async () => db;",
    `    exports.openDatabaseAsync = async () => db;
    exports.load = async () => ({ execute: db.runAsync, select: db.getAllAsync });
    exports.writeBatch = statements => db.withTransactionAsync(async () => {
      for (const { sql, params } of statements) await db.runAsync(sql, params);
    });`,
  )
  .replace(
    "  try {\n    await esbuild.build({",
    `  fs.writeFileSync(tauri, 'exports.invoke = (command, args) => { if (command !== "offline_write_batch") throw new Error(command); return require(' + JSON.stringify(sqlite) + ').writeBatch(args.statements); };');
  global.window = { __TAURI_INTERNALS__: {}, addEventListener() {}, removeEventListener() {} };
  try {
    await esbuild.build({`,
  )
  .replace(
    "[/^expo-sqlite$/, sqlite]",
    "[/^@tauri-apps\\/plugin-sql$/, sqlite], [/^@tauri-apps\\/api\\/core$/, tauri]",
  )
  .replace(
    "[/^react-native$/, react]",
    "[/^@\\/lib\\/offline\\/downloadRuntime$/, react]",
  );
if (!downloadTest.includes("exports.load =") || !downloadTest.includes("exports.writeBatch =")) {
  throw new Error("Revisar la adaptación del puente de SQLite para las pruebas de escritorio");
}
writeChanged(
  path.join(root, "desktop/scripts/test_offline_downloads.cjs"),
  "// Adaptado con npm run sync:shared; fuente: mobile/scripts/test_offline_downloads.cjs\n" +
    downloadTest,
);

// Reutilizar los casos de estudio del móvil con la base y el repositorio de PC.
const studyTest = fs
  .readFileSync(
    path.join(root, "mobile/scripts/test_chapter_study.cjs"),
    "utf8",
  )
  .replaceAll("'./lib/", "'./src/lib/")
  .replace(
    "export * from './src/lib/offline/chapterStudyDownload';",
    `export * from './src/lib/offline/chapterStudyDownload';
          export * as offlineRepo from './src/lib/repo'; export * as db from './src/lib/offline/db';
          export * as bibles from './src/lib/offline/bibleStore';`,
  )
  .replace(
    "if request['method'] == 'exec':",
    `if request['method'] == 'batch':
    db.execute('BEGIN')
    for statement in request['params']:
        db.execute(statement['sql'], statement['params'])
    result = None
elif request['method'] == 'exec':`,
  )
  .replace(
    "    let failWrite = false;",
    `    exports.writeBatch = statements => query('batch', '', statements);
    exports.load = async () => {
      const db = await exports.openDatabaseAsync();
      return { execute: db.runAsync, select: db.getAllAsync };
    };
    let failWrite = false;`,
  )
  .replace(
    "    exports.getCommentaries =",
    `    exports.getApiToken = () => null;
    for (const method of ['listBibles', 'listBooks', 'getVerses']) {
      exports[method] = async () => { throw new Error('Sin red'); };
    }
    exports.getCommentaries =`,
  )
  .replace(
    "  try {\n    const outfile",
    `  global.window = { __TAURI_INTERNALS__: {}, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  const tauriPath = path.join(temporary, 'tauri.cjs');
  fs.writeFileSync(tauriPath, 'exports.invoke = (command, args) => { if (command !== "offline_write_batch") throw new Error(command); return require(' + JSON.stringify(sqlitePath) + ').writeBatch(args.statements); };');
  try {
    const outfile`,
  )
  .replace("filter: /^expo-sqlite$/", "filter: /^@tauri-apps\\/plugin-sql$/")
  .replace(
    "build.onResolve({ filter: /^@\\/lib\\/api$/",
    `build.onResolve({ filter: /^@tauri-apps\\/api\\/core$/ }, () => ({ path: tauriPath, external: true }));
        build.onResolve({ filter: /^@\\/lib\\/api$/`,
  )
  .replace(
    "    console.log('ok estudio:",
    `    await require('./check_offline_reading.cjs')(study, () => { delete require.cache[outfile]; return require(outfile); });
    console.log('ok estudio:`,
  );
writeChanged(
  path.join(root, "desktop/scripts/test_chapter_study.cjs"),
  "// Adaptado con npm run sync:shared; fuente: mobile/scripts/test_chapter_study.cjs\n" +
    studyTest,
);
