# 13 — Preparar el APK de distribución directa

## Android 4.6.0 · código 64

El APK universal `BibliaAPP-4.6.0-dvg-release.apk` actualiza las versiones 4.5.2, 4.5.3 y 4.5.4 sin desinstalarla. La versión para ARM64 se llama `BibliaAPP-4.6.0-dvg-arm64-release.apk`. Ambas usan el paquete `com.bibliaapp.mobile`, la firma de distribución y los esquemas `bibliaapp` y `bibliaapp-internal`.

El catálogo se elige por la variante interna. El identificador de distribución se activa de forma explícita, según la [guía de variantes](./26-variantes-y-licencias-biblicas.md). Los perfiles normales de Expo no cambian. Tras actualizar, abrir el lector con conexión para que [se reparen los textos descargados](./19-descargas-offline.md).

## Requisitos del servidor

```bash
source /etc/profile.d/android-sdk.sh
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64
node -v    # Node 24
java -version
```

SDK en `/opt/android-sdk` (platform 36, build-tools 36, NDK 27).

---

## Compilar de nuevo

Desde la raíz del proyecto unificado, instalar primero las dependencias compartidas con `npm ci`. En el servidor usar la fuente de desarrollo. El empaquetado necesita una configuración de firma privada, descrita en la [guía de firma](./40-firma-de-release.md).

```bash
cd mobile
npm ci
npm run check
npm run check:native:dvg
mkdir -p releases
npm run build:android:dvg
```

Si es necesario regenerar `android/`, usar `BIBLIA_DVG_APK=1 APP_VARIANT=internal EXPO_PUBLIC_APP_VARIANT=internal npm run prebuild:android` y repetir la comprobación nativa. El proyecto generado no se versiona. En un entorno con el wrapper ya preparado, conservar Gradle 8.14.3.

El script deja el APK universal en la carpeta `releases/`. Es posible fijar `RELEASE_DIR` para usar otra ubicación. Para ARM64, tras guardar el universal fuera del árbol de Gradle, ejecutar `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` desde `android/` con las mismas variables. Copiar el resultado bajo el nombre específico de ARM64.

## Verificar y publicar

1. Revisar la firma con `apksigner verify --print-certs`, la alineación con `zipalign -c -P 16 4` y la versión con `aapt dump badging`. Comprobar las arquitecturas y que los dos APK contienen el mismo código JavaScript.
2. En un emulador de prueba, instalar sobre 4.5.2 mediante `adb install -r`. Conservar una descarga anterior y verificar Juan 12:36 después de conectar y volver a desconectar el dispositivo.
3. Publicar el APK universal y verificar el SHA-256 de la descarga. La API elige versiones numéricas completas y distingue las variantes de arquitectura. En empates prefiere el nombre firmado con el sufijo `-dvg`. El aviso de descarga de la web aparece en navegadores Android y se puede cerrar para la versión actual.

## Desfase entre app.json y android/ (guardián)

`android/` **no está en el repo** (`.gitignore`) y **no se regenera** en cada
build: `expo prebuild` es manual. Así que puede quedarse atrás respecto a
`app.json` / `app.config.ts` sin que nada avise, y salir un APK que dice una
cosa mientras el bundle cree otra. Ha pasado dos veces: el `versionCode`
(app.json en 37, gradle en 38 subido a mano) y el esquema/paquete de la
variante, que congelaba el OAuth de Google tras elegir cuenta.

```bash
npm run check:native
```

Va enganchado a `build:android:release`, así que el build **se para** si no
cuadran:

| Comprobación | Nivel | Por qué |
|--------------|-------|---------|
| `expo.version` ↔ `versionName` | error | es el nombre de versión que ve el usuario |
| `expo.android.versionCode` ↔ `versionCode` | error | Play rechaza un versionCode que no crece |
| paquete de la variante ↔ `applicationId` | aviso | cuál es el correcto depende de con qué variante quieras compilar |
| esquema de la variante ↔ `AndroidManifest` | aviso | sin él, los redirects de OAuth no tienen quién los recoja |
| firma del `release` ↔ keystore real | error | con la de debug el APK no se instala encima de lo publicado, y cualquiera puede firmar una «actualización» ([40](./40-firma-de-release.md)) |

El paquete y el esquema se resuelven evaluando `app.config.ts` con las mismas
variables de entorno del build (`APP_VARIANT` / `EXPO_PUBLIC_APP_VARIANT`), así
que sirve tal cual para las dos variantes.

La verificación específica `check:native:dvg` considera bloqueantes las discrepancias de identidad y esquemas del APK directo. La comparación de un proyecto de distribución directa con el perfil genérico `internal` puede advertir de su paquete distinto.

## Cuatro cosas que rompen el build y no se ven venir

`android/` no está en el repo, así que cada `expo prebuild` deshace los ajustes
que necesita este proyecto. Las tres primeras ya las vigila
`npm run check:native` y paran el build con la orden para arreglarlas:

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Class ... JvmVendorSpec does not have member field 'IBM_SEMERU'`, falla al configurar | el wrapper volvió a Gradle 9.x | fijar `gradle-8.14.3-bin.zip` en `android/gradle/wrapper/gradle-wrapper.properties` |
| lo mismo, o el build busca un JDK por vendor | falta la propiedad | `org.gradle.jvm.toolchain.foojay.enabled=false` en `android/gradle.properties` |
| `SDK location not found`, falla al evaluar el proyecto raíz | `ANDROID_HOME` sale de `/etc/profile.d/android-sdk.sh`, que solo se lee en sesiones de inicio: una consola cualquiera o una tarea en segundo plano no lo tienen | ya resuelto: `build:android:release` exporta `ANDROID_HOME=${ANDROID_HOME:-/opt/android-sdk}` antes de nada |
| `createBundleReleaseJsAndAssets` muere con `EACCES ... rmdir '/tmp/metro-cache/00'` | la caché de Metro en `/tmp` quedó de otro usuario | ya resuelto: `build:android:release` usa `TMPDIR=$PWD/.build-tmp` |

Y una quinta que no es del proyecto: si Gradle no resuelve
`repo.maven.apache.org` («Fallo temporal en la resolución del nombre»), es un
corte de red. Se reintenta y sigue desde donde estaba.

## Notas técnicas

- **Gradle 9.3.1** (default Expo 56) falla con `JvmVendorSpec IBM_SEMERU`; usar **8.14.3**.
- Propiedad añadida: `org.gradle.jvm.toolchain.foojay.enabled=false` en `gradle.properties`.
- Build multi-ABI (`armeabi-v7a`, `arm64-v8a`, `x86`, `x86_64`) — APK ~80–120 MB.
- Para APK más pequeño: `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`

---

## Push notifications en APK release

Este build incluye `expo-notifications`. Los push requieren:

1. Permiso de notificaciones en Android 13+.
2. Token registrado en `/api/notifications/push-token` al iniciar sesión.
3. Para producción estable, configurar **EAS Project ID** en `app.json` (`extra.eas.projectId`).
