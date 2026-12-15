const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const esbuild = require('esbuild');
const { JSDOM } = require('jsdom');
const React = require('react');
const { createRoot } = require('react-dom/client');

async function main() {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'biblia-auth-desktop-'));
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
  const originalFetch = globalThis.fetch;
  const userA = { id: 1, name: 'Lector A', role: 'user' };
  const userB = { id: 2, name: 'Lector B', role: 'user' };
  const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
  let auth, root, getter, remoteUser, failures = 0;
  const pending = [];
  const makePending = () => { const request = deferred(); pending.push(request); return request; };
  global.authServices = {};
  try {
    await esbuild.build({
      stdin: { contents: `export { AuthProvider, useAuth } from './src/context/AuthContext'; export * as actualApi from './src/lib/api'; export * as sessionStore from './src/lib/sessionStore';`, resolveDir: path.resolve(__dirname, '..'), loader: 'ts' },
      outfile: path.join(temporary, 'auth.cjs'), bundle: true, platform: 'node', format: 'cjs', define: { 'import.meta.env': '{}' },
      plugins: [{ name: 'auth-boundaries', setup(build) {
        build.onResolve({ filter: /^react(?:\/.*)?$/ }, args => ({ path: require.resolve(args.path), external: true }));
        for (const [filter, body] of [
          [/^@\/lib\/api$/, `export const setApiTokenGetter = (...args) => global.authServices.setApiTokenGetter(...args); export const getMe = (...args) => global.authServices.getMe(...args); export const login = (...args) => global.authServices.login(...args); export const logout = (...args) => global.authServices.logout(...args);`],
          [/^@\/lib\/repo$/, 'export const prepareOfflineForUser = async () => {};'],
          [/^@\/lib\/sync$/, 'export const syncAll = async () => {};'],
          [/^@\/lib\/googleAuth$/, 'export const startGoogleSignIn = async () => "google-token";'],
          [/^@tauri-apps\/plugin-store$/, 'export const load = async () => { if (!global.tauriStore) throw Error("Almacén no disponible"); return global.tauriStore; };'],
        ]) build.onResolve({ filter }, () => ({ path: body, namespace: 'boundary' }));
        build.onLoad({ filter: /.*/, namespace: 'boundary' }, args => ({ contents: args.path }));
      } }],
    });
    const { AuthProvider, useAuth, actualApi, sessionStore } = require(path.join(temporary, 'auth.cjs'));
    function Observe() { auth = useAuth(); return null; }
    async function mount() {
      root = createRoot(document.getElementById('root'));
      await React.act(async () => root.render(React.createElement(AuthProvider, null, React.createElement(Observe))));
    }
    async function scenario(name, run) {
      localStorage.clear(); remoteUser = userA; getter = () => null; pending.length = 0; root = null;
      global.authServices = {
        setApiTokenGetter: next => { getter = next; },
        getMe: async () => ({ user: remoteUser }),
        login: async () => ({ user: remoteUser, token: remoteUser === userA ? 'token-A' : 'token-B' }),
        logout: async () => ({ success: true }),
      };
      try { await run(); console.log('✓ ' + name); }
      catch (error) { failures++; console.error('FALLA ' + name + ': ' + error.message); }
      finally {
        await React.act(async () => { root?.unmount(); for (const request of pending) request.resolve({ user: userA }); });
        globalThis.fetch = originalFetch;
      }
    }
    await scenario('migra la caché antigua y no la asocia con otra credencial tras una escritura interrumpida', async () => {
      localStorage.setItem('bibliaapp_session', 'legacy-token');
      localStorage.setItem('bibliaapp_user', JSON.stringify(userA));
      assert.equal((await sessionStore.loadSession()).user.id, 1);
      await sessionStore.sessionStorage.setItemAsync('bibliaapp_session', 'new-token');
      assert.equal((await sessionStore.loadSession()).user, null);
      assert.equal((await sessionStore.loadSession()).token, 'new-token');
    });
    await scenario('rechaza perfiles dañados o ligados a otra cuenta', async () => {
      localStorage.setItem('bibliaapp_session', 'token-A');
      for (const cached of ['{broken', JSON.stringify({ sessionToken: 'other', user: userB }), JSON.stringify({ sessionToken: 'token-A', user: { id: -1 } })]) {
        localStorage.setItem('bibliaapp_user', cached);
        assert.equal((await sessionStore.loadSession()).user, null);
      }
    });
    await scenario('restaura la sesión y guarda el token renovado', async () => {
      await sessionStore.saveSession('token-A', userA);
      global.authServices.getMe = async () => ({ user: userA, token: 'renewed-A' });
      await mount();
      assert.equal(auth.token, 'renewed-A');
      assert.equal((await sessionStore.loadSession()).token, 'renewed-A');
      assert.equal(getter(), 'renewed-A');
    });
    await scenario('un 403 conserva la sesión y el perfil guardados', async () => {
      await sessionStore.saveSession('token-A', userA);
      global.authServices.getMe = async () => { throw Object.assign(new Error('Sin permiso temporal'), { status: 403 }); };
      await mount();
      assert.equal(auth.token, 'token-A');
      assert.equal(auth.user.id, 1);
    });
    await scenario('sin red se conserva el perfil para leer offline', async () => {
      await sessionStore.saveSession('token-A', userA);
      global.authServices.getMe = async () => { throw new TypeError('Failed to fetch'); };
      await mount();
      assert.equal(auth.token, 'token-A'); assert.equal(auth.user.id, 1); assert.equal(auth.isOffline, true);
    });
    await scenario('un 401 borra la sesión inválida', async () => {
      await sessionStore.saveSession('token-A', userA);
      global.authServices.getMe = async () => { throw Object.assign(new Error('No autorizado'), { status: 401 }); };
      await mount();
      assert.equal(auth.token, null); assert.equal((await sessionStore.loadSession()).token, null);
    });
    await scenario('una respuesta tardía no revive una sesión cerrada', async () => {
      await sessionStore.saveSession('token-A', userA); await mount();
      const request = makePending(); global.authServices.getMe = () => request.promise;
      let refresh;
      await React.act(async () => { refresh = auth.refreshUser(); });
      await React.act(async () => { await auth.logout(); });
      await React.act(async () => { request.resolve({ user: userA }); await refresh; });
      assert.equal(auth.user, null); assert.equal(auth.token, null); assert.equal((await sessionStore.loadSession()).user, null);
    });
    await scenario('el cierre local no espera una red colgada y usa la credencial saliente', async () => {
      await sessionStore.saveSession('token-A', userA); await mount();
      const request = makePending(); let revoked;
      global.authServices.logout = token => { revoked = token; return request.promise; };
      let logout;
      await React.act(async () => { logout = auth.logout(); });
      assert.equal(auth.token, null); assert.equal(auth.user, null); assert.equal(getter(), null); assert.equal(revoked, 'token-A');
      await React.act(async () => { request.resolve({ success: true }); await logout; });
    });
    await scenario('una respuesta de A no sustituye el login posterior de B', async () => {
      await sessionStore.saveSession('token-A', userA); await mount();
      const request = makePending(); global.authServices.getMe = () => request.promise;
      let refresh;
      await React.act(async () => { refresh = auth.refreshUser(); });
      remoteUser = userB; global.authServices.getMe = async () => ({ user: userB });
      await React.act(async () => { await auth.login('b@example.invalid', 'fixture'); });
      await React.act(async () => { request.resolve({ user: userA }); await refresh; });
      assert.equal(auth.user.id, 2); assert.equal((await sessionStore.loadSession()).user.id, 2); assert.equal(auth.token, 'token-B');
    });
    await scenario('las renovaciones simultáneas comparten una sola consulta', async () => {
      await sessionStore.saveSession('token-A', userA); await mount();
      const request = makePending(); let calls = 0;
      global.authServices.getMe = () => { calls++; return request.promise; };
      let first, second;
      await React.act(async () => { first = auth.refreshUser(); second = auth.refreshUser(); });
      await React.act(async () => { request.resolve({ user: userA }); await Promise.all([first, second]); });
      assert.equal(calls, 1);
    });
    await scenario('getMe rechaza HTML y JSON incompleto sin convertirlos en logout', async () => {
      for (const payload of ['<html>Proxy unavailable</html>', '{}', '{"user":{"id":0}}']) {
        globalThis.fetch = async () => new Response(payload, { status: 200 });
        await assert.rejects(actualApi.getMe(), /incompleta|perfil|sesión/i);
      }
      globalThis.fetch = async () => new Response('{"user":null}', { status: 200 });
      assert.equal((await actualApi.getMe()).user, null);
    });
    await scenario('logout fija el Bearer recibido aunque cambie la sesión actual', async () => {
      actualApi.setApiTokenGetter(() => 'new-login'); let authorization;
      globalThis.fetch = async (url, options) => { authorization = new Headers(options.headers).get('Authorization'); return new Response('{"success":true}'); };
      await actualApi.logout('previous-login'); assert.equal(authorization, 'Bearer previous-login');
    });
    await scenario('el almacén Tauri conserva y limpia la sesión con guardados explícitos', async () => {
      const values = new Map([['bibliaapp_session', 'legacy'], ['bibliaapp_user', userA]]); let saves = 0;
      global.tauriStore = { get: async key => values.get(key), set: async (key, value) => values.set(key, value), delete: async key => values.delete(key), save: async () => { saves++; } };
      window.__TAURI_INTERNALS__ = {};
      try {
        assert.equal((await sessionStore.loadSession()).user.id, 1);
        await sessionStore.saveSession('token-B', userB);
        assert.deepEqual(await sessionStore.loadSession(), { token: 'token-B', user: userB });
        await sessionStore.clearSession(); assert.equal((await sessionStore.loadSession()).user, null);
        assert.ok(saves >= 4);
      } finally { delete window.__TAURI_INTERNALS__; delete global.tauriStore; }
    });
    if (failures) throw new Error(failures + ' casos de sesión fallidos');
  } finally {
    globalThis.fetch = originalFetch; dom.window.close(); delete global.authServices;
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
