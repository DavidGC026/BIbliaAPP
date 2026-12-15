# Términos, privacidad y aceptación en el registro

Fecha: 15 de julio de 2026.

Cubre los requisitos legales de tiendas descritos en `mobile/docs-faltantes/README.md`
(política de privacidad pública, términos de uso y aceptación al crear cuenta).

## Páginas públicas

| Página | Ruta | Archivo |
|--------|------|---------|
| Términos y condiciones | `/terminos` | `app/terminos/page.tsx` |
| Aviso de privacidad | `/privacidad` | `app/privacidad/page.tsx` |
| Normas de la comunidad | `/normas-comunidad` | `app/normas-comunidad/page.tsx` |

Ambas usan el envoltorio compartido `components/legal/legal-page.tsx`, que define:

- `LEGAL_CONTACT_EMAIL` — correo de contacto legal (**revisar/ajustar**: actualmente `soporte@dvguzman.com`).
- `LEGAL_LAST_UPDATED` — fecha de última actualización mostrada en ambas páginas.
- Maquetación, estilos de prosa y footer con enlaces cruzados.

Las páginas legales son públicas y quedan fuera de las reglas de autenticación y CORS de `proxy.ts`.

URLs de producción (para fichas de tienda y builds móviles):

```text
https://biblia2.dvguzman.com/terminos
https://biblia2.dvguzman.com/privacidad
https://biblia2.dvguzman.com/normas-comunidad
```

Las normas de la comunidad son estrictas con el contenido subido: prohíben contenido sexual,
violento, de odio, acoso, datos personales de terceros, material con copyright ajeno,
suplantación, spam/fraude y desinformación peligrosa; incluyen reglas específicas para imágenes
y archivos (solo contenido propio o con licencia, nunca fotos de menores sin permiso de tutores),
escala de sanciones y reporte por correo.

### Contenido cubierto

- **Privacidad**: datos de cuenta (nombre, correo, usuario, rol, contraseña scrypt, avatar),
  contenido sincronizado (notas, resaltados, favoritos, publicaciones, archivos), Google OAuth,
  tokens push de Expo, SQLite/SecureStore en móvil, terceros (Google, Expo, Resend, Unsplash),
  seguridad, retención (30 días tras eliminación), procedimiento de eliminación de cuenta por
  correo, derechos ARCO, menores.
- **Términos**: descripción del servicio sin fines de lucro, cuentas, conducta, contenido de
  usuarios y licencia, moderación, texto bíblico y licencias por traducción, disponibilidad sin
  garantías, limitación de responsabilidad, suspensión, ley aplicable (México).

## Aceptación al crear cuenta

### Web (`components/auth-screen.tsx`)

- En la vista **registro** hay un checkbox obligatorio «He leído y acepto los términos…» con
  enlaces a `/terminos` y `/privacidad`; el botón *Crear Cuenta* queda deshabilitado hasta marcarlo.
- Bajo *Continuar con Google* se muestra la leyenda de aceptación (el flujo Google también puede
  crear cuenta).
- El formulario envía `acceptTerms: true` al registrarse.

### Backend (`app/api/auth/register/route.ts`)

Rechaza con `400` cualquier registro sin `acceptTerms === true`. Clientes externos (móvil futuro,
escritorio) deben enviar ese campo cuando implementen registro.

### Móvil (`mobile/app/login.tsx`)

No hay registro nativo en v1, pero el login con Google puede crear cuenta, así que la pantalla
muestra «Al iniciar sesión o crear una cuenta aceptas…» con enlaces que abren
`LEGAL_URLS.terms` / `LEGAL_URLS.privacy` (o la pantalla `/legal` si no están configuradas).

Variables para builds públicos (ver `mobile/app.config.ts`):

```text
EXPO_PUBLIC_TERMS_URL=https://biblia2.dvguzman.com/terminos
EXPO_PUBLIC_PRIVACY_URL=https://biblia2.dvguzman.com/privacidad
EXPO_PUBLIC_COMMUNITY_GUIDELINES_URL=https://biblia2.dvguzman.com/normas-comunidad
```

## Visibilidad permanente

- **Web**: `components/legal/legal-footer.tsx` muestra los tres enlaces en pequeño al pie
  de la app; se renderiza al final del contenido de cada sección (`app/page.tsx`) y bajo el
  formulario de login (`components/auth-screen.tsx`).
- **Móvil**: `mobile/components/LegalLinksFooter.tsx` muestra Términos · Privacidad ·
  Normas de la comunidad al pie de la pestaña Perfil (invitado y autenticado), abriendo
  `LEGAL_URLS.*` o la pantalla `/legal` como respaldo.

## Pendientes relacionados

- Confirmar el correo real de contacto en `LEGAL_CONTACT_EMAIL`.
- Página/flujo de **eliminación de cuenta** (hoy la política indica solicitud por correo);
  el backend aún no tiene endpoint de autoborrado (`mobile/docs-faltantes/README.md`, sección 2).
- Revisión final por una persona con conocimiento legal antes de publicar en tiendas.
