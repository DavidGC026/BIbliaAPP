const assert = require('node:assert/strict');
const { test } = require('node:test');
const { buildSync } = require('esbuild');
const Module = require('node:module');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const React = require('react');
const { createRoot } = require('react-dom/client');

test('lectura en voz alta: controles y cancelación', async t => {
  const file = path.resolve(__dirname, '../lib/use-bible-audio.ts');
  const compiled = new Module(file, module); compiled.filename = file; compiled.paths = Module._nodeModulePaths(path.dirname(file));
  compiled._compile(buildSync({ entryPoints: [file], bundle: true, write: false, platform: 'node', format: 'cjs', external: ['react'] }).outputFiles[0].text, file);
  const { useBibleAudio } = compiled.exports;
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost' });
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const players = [], speeches = [], calls = [];
  global.Audio = class {
    constructor(url) { this.src = url; players.push(this); }
    play() { calls.push('audio.play'); return Promise.resolve(); }
    pause() { calls.push('audio.pause'); }
    load() {}
    removeAttribute() { this.src = ''; }
  };
  global.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  window.speechSynthesis = {
    getVoices: () => [{ name: 'Español', voiceURI: 'es-test', lang: 'es-MX' }],
    speak: speech => { speeches.push(speech); }, cancel: () => calls.push('speech.cancel'),
    pause: () => calls.push('speech.pause'), resume: () => calls.push('speech.resume'),
    addEventListener() {}, removeEventListener() {},
  };
  let controls, root;
  const loadVoices = async () => ({ available: true, voices: [{ id: 'alex', name: 'Alex', lang: 'es', gender: 'male' }] });
  const base = { chapterLabel: 'Génesis 1', verses: [{ verse: 1, text: 'Principio' }, { verse: 2, text: 'Tierra' }], loadVoices, audioUrl: (text, voice, rate) => `/${voice}/${rate}/${text}` };
  function Observe(props) { controls = useBibleAudio(props); return null; }
  async function run(name, fn) {
    await t.test(name, async () => {
      players.length = speeches.length = calls.length = 0;
      root = createRoot(document.getElementById('root'));
      await React.act(async () => root.render(React.createElement(Observe, base)));
      try { await fn(); } finally { await React.act(async () => root.unmount()); }
    });
  }
  const act = fn => React.act(async () => fn());
  await run('la alternativa local se puede pausar y reanudar', async () => {
    await act(() => controls.play()); const failed = players.at(-1).onerror;
    await act(() => failed()); assert.equal(speeches.length, 1); assert.equal(controls.engine, 'browser');
    await act(() => controls.pause()); assert.equal(calls.at(-1), 'speech.pause');
    await act(() => controls.play()); assert.equal(calls.at(-1), 'speech.resume');
    await act(() => failed()); assert.equal(speeches.length, 1);
  });
  await run('velocidad y voz nuevas se aplican desde el primer reinicio', async () => {
    await act(() => controls.play());
    await act(() => controls.setRate(1.5)); assert.ok(players.at(-1).src.includes('/1.5/'));
    await act(() => controls.setKokoroVoice('dora')); assert.ok(players.at(-1).src.startsWith('/dora/1.5/'));
    await act(() => controls.setBrowserVoice(window.speechSynthesis.getVoices()[0]));
    assert.equal(speeches.at(-1).voice.voiceURI, 'es-test'); assert.equal(speeches.at(-1).rate, 1.5);
  });
  await run('eventos del audio anterior no avanzan ni reinician después de detener', async () => {
    await act(() => controls.play()); const old = players.at(-1); const ended = old.onended, failed = old.onerror;
    await act(() => controls.next()); const count = players.length;
    await act(() => { ended(); failed(); }); assert.equal(players.length, count); assert.equal(speeches.length, 0);
    const lastEnded = players.at(-1).onended;
    await act(() => controls.stop()); await act(() => lastEnded());
    assert.equal(players.length, count); assert.equal(controls.isPlaying, false);
  });
  await run('saltar mientras está pausado reanuda el versículo elegido', async () => {
    await act(() => controls.play()); await act(() => controls.pause()); await act(() => controls.next());
    await act(() => controls.play()); assert.ok(players.at(-1).src.endsWith('/Tierra'));
  });
  await run('silenciar y reactivar afectan también a la voz local', async () => {
    await act(() => controls.setEngine('browser')); await act(() => controls.play());
    await act(() => controls.setMuted(true)); assert.equal(speeches.at(-1).volume, 0);
    await act(() => controls.setMuted(false)); assert.equal(speeches.at(-1).volume, 1);
  });
  await run('cambiar de capítulo detiene el audio y descarta sus eventos', async () => {
    await act(() => controls.play()); const ended = players.at(-1).onended;
    await act(() => root.render(React.createElement(Observe, { ...base, chapterLabel: 'Génesis 2' })));
    await act(() => ended()); assert.equal(controls.isPlaying, false); assert.equal(players.length, 1);
  });
  await run('desmontar el reproductor cancela sus eventos pendientes', async () => {
    await act(() => controls.play()); const failed = players.at(-1).onerror;
    await act(() => root.render(null)); await act(() => failed()); assert.equal(speeches.length, 0);
  });
  await run('si la voz tarda, repite el mismo versículo localmente y descarta el audio atrasado', async () => {
    const oldTimeout = window.setTimeout;
    let timeout;
    window.setTimeout = callback => { timeout = callback; return 42; };
    try {
      await act(() => controls.play());
      const delayed = players.at(-1).onended;
      assert.equal(controls.preparing, true);
      await act(() => timeout());
      assert.equal(controls.usingBackup, true);
      assert.equal(controls.preparing, false);
      assert.equal(speeches.at(-1).text, 'Principio');
      await act(() => delayed());
      assert.equal(controls.currentVerseIndex, 0);
      await act(() => controls.setKokoroVoice('alex'));
      assert.equal(controls.usingBackup, false);
      await act(() => players.at(-1).onplaying());
      assert.equal(controls.preparing, false);
    } finally { window.setTimeout = oldTimeout; }
  });
  await run('sin voces instaladas espera el MP3 y permite reintentar donde falló', async () => {
    const oldTimeout = window.setTimeout;
    const oldVoices = window.speechSynthesis.getVoices;
    let delay;
    window.speechSynthesis.getVoices = () => [];
    window.setTimeout = (_, ms) => { delay = ms; return 42; };
    try {
      await act(() => controls.next());
      await act(() => controls.play());
      assert.ok(delay > 30000);
      await act(() => players.at(-1).onerror());
      await act(() => speeches.at(-1).onerror({ error: 'voice-unavailable' }));
      assert.equal(controls.isPlaying, false);
      assert.equal(controls.currentVerseIndex, 1);
      assert.equal(controls.engine, 'kokoro');
      assert.ok(controls.error);
      await act(() => controls.play());
      assert.ok(players.at(-1).src.endsWith('/Tierra'));
      assert.equal(controls.error, null);
    } finally {
      window.setTimeout = oldTimeout;
      window.speechSynthesis.getVoices = oldVoices;
    }
  });
  await run('cancelar durante la carga no activa una voz fantasma', async () => {
    await act(() => controls.play());
    const fail = players.at(-1).onerror;
    await act(() => controls.pause());
    await act(() => fail());
    assert.equal(controls.preparing, false);
    assert.equal(speeches.length, 0);
    await act(() => controls.play());
    assert.equal(controls.preparing, true);
    await act(() => controls.stop());
    assert.equal(controls.preparing, false);
  });
  await run('el final del capítulo queda detenido', async () => {
    await act(() => controls.play()); await act(() => players.at(-1).onended());
    assert.equal(controls.currentVerseIndex, 1);
    await act(() => players.at(-1).onended()); assert.equal(controls.isPlaying, false);
  });
  dom.window.close();
});
