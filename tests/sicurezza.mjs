// Test di regressione di sicurezza: injection negli URL, sink DOM pericolosi,
// link esterni, risorse remote e segreti nel repository.
// Uso: npm test  (node --test, nessuna dipendenza aggiuntiva)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { telUrl, mapsUrl } from '../src/turni.js'
import dataset from '../data/turni.json' with { type: 'json' }

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function filesIn(dir, filter = () => true) {
  const out = []
  for (const nome of readdirSync(join(ROOT, dir))) {
    const p = join(ROOT, dir, nome)
    if (statSync(p).isDirectory()) out.push(...filesIn(join(dir, nome), filter))
    else if (filter(p)) out.push(p)
  }
  return out
}

const sorgentiJS = filesIn('src', (p) => /\.(jsx?|css)$/.test(p))
  .map((p) => [p, readFileSync(p, 'utf8')])

test('telUrl: injection di scheme e caratteri viene neutralizzata', () => {
  const payload = '075-123456"; javascript:alert(1)//'
  const risultato = telUrl(payload)
  assert.match(risultato, /^tel:[\d+]+$/, risultato)
  assert.ok(!risultato.includes('javascript'), risultato)
  assert.equal(telUrl('075-8000502'), 'tel:0758000502')
})

test('mapsUrl: scheme costante e query sempre codificata', () => {
  const payload = 'x" onmouseover="alert(1) javascript:alert(2)'
  const risultato = mapsUrl({ nome: payload, indirizzo: payload }, payload)
  assert.ok(risultato.startsWith('https://www.google.com/maps/search/?api=1&query='))
  assert.ok(risultato.includes(encodeURIComponent(payload)))
  assert.ok(!risultato.includes('" onmouseover'), risultato)
})

test('nessun sink DOM pericoloso nei sorgenti', () => {
  const pattern = /dangerouslySetInnerHTML|innerHTML\s*=|outerHTML\s*=|document\.write|\beval\s*\(|new Function|postMessage|serviceWorker/
  for (const [path, contenuto] of sorgentiJS) {
    assert.ok(!pattern.test(contenuto), `sink pericoloso in ${path}`)
  }
})

test('storage: solo rimozione della chiave legacy ultimaZona nel wrapper (issue #51)', () => {
  const patternStorage = /localStorage|sessionStorage/
  const patternLettureScritture = /\.(?:getItem|setItem)\s*\(/
  for (const [path, contenuto] of sorgentiJS) {
    assert.ok(!patternLettureScritture.test(contenuto), `lettura o scrittura storage in ${path}`)
    if (path.endsWith(join('src', 'storage.js'))) continue
    assert.ok(!patternStorage.test(contenuto), `storage fuori dal wrapper in ${path}`)
  }
  const wrapper = readFileSync(join(ROOT, 'src', 'storage.js'), 'utf8')
  const accessi = [...wrapper.matchAll(/(?:localStorage|sessionStorage)\.(getItem|setItem|removeItem)\s*\(\s*['"]([^'"]+)['"]\s*\)/g)]
  assert.deepEqual(accessi.map((m) => [m[1], m[2]]), [['removeItem', 'ultimaZona']])
  assert.ok(!/\.(?:getItem|setItem|clear|key)\s*\(/.test(wrapper) && !wrapper.includes('sessionStorage'),
    'accessi storage imprevisti nel wrapper: solo window.localStorage.removeItem("ultimaZona") è consentito')
})

test('rimuoviUltimaZona: rimuove la chiave legacy e tollera errori del browser', async () => {
  const { rimuoviUltimaZona } = await import('../src/storage.js')
  assert.equal(typeof rimuoviUltimaZona, 'function')
  const chiavi = []
  const precedenteWindow = globalThis.window
  try {
    globalThis.window = { localStorage: { removeItem: (chiave) => chiavi.push(chiave) } }
    rimuoviUltimaZona()
    assert.deepEqual(chiavi, ['ultimaZona'])
    globalThis.window = { localStorage: { removeItem: () => { throw new Error('private mode') } } }
    assert.doesNotThrow(() => rimuoviUltimaZona())
  } finally {
    if (precedenteWindow === undefined) delete globalThis.window
    else globalThis.window = precedenteWindow
  }
})

test('nessuna classe colore raw nei componenti JSX (anti-pattern MASTER.md, issue #44)', () => {
  const pattern = /\b(?:gray|brand|amber|red)-\d|\bbg-white\b|\btext-white\b|#[0-9a-fA-F]{3,8}\b/
  for (const [path, contenuto] of sorgentiJS) {
    if (!path.endsWith('.jsx')) continue
    assert.ok(!pattern.test(contenuto), `classe colore raw in ${path}`)
  }
})

test('ogni link target=_blank ha rel=noreferrer', () => {
  for (const [path, contenuto] of sorgentiJS) {
    const links = contenuto.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? []
    for (const link of links) {
      assert.ok(/rel="[^"]*noreferrer/.test(link), `rel mancante in ${path}: ${link}`)
    }
  }
})

test('index.html: nessuna risorsa remota (script, stylesheet, font)', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8')
  assert.ok(!/<script[^>]*src="http/.test(html), 'script remoto')
  assert.ok(!/<link[^>]*href="http/.test(html), 'link remoto')
  assert.ok(!html.includes('fonts.googleapis') && !html.includes('fonts.gstatic'), 'Google Fonts residuo')
})

test('tutte le fonti nel dataset sono sul host ufficiale (regressione fix href)', () => {
  const host = 'https://www.umbria.federfarma.it/'
  for (const t of dataset.turni) {
    // fonte vuota ammessa per import da file locale (issue #25): la provenienza
    // è in data/importi/storico.json; se presente vale il vincolo di host
    if (t.fonte === '') continue
    assert.ok(t.fonte.startsWith(host), t.fonte)
    assert.ok(!t.fonte.includes('@'), t.fonte)
  }
  for (const a of dataset.ambiti) {
    for (const f of a.fonti) {
      assert.ok(f.url.startsWith(host), f.url)
      assert.ok(!f.url.includes('@'), f.url)
    }
  }
  assert.ok(dataset.meta.fonte.startsWith(host))
})

test('nessun segreto nei file di testo del repository', () => {
  const pattern = /ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|api[_-]?key\s*[:=]\s*['"][^'"]{8,}|password\s*[:=]\s*['"][^'"]{4,}/i
  const file = [
    ...filesIn('src', (p) => /\.(jsx?|css)$/.test(p)),
    ...filesIn('scripts', (p) => p.endsWith('.py') || p.endsWith('.md')),
    ...filesIn('tests', (p) => /\.(mjs|py)$/.test(p)),
    join(ROOT, 'index.html'), join(ROOT, 'package.json'),
    join(ROOT, 'README.md'), join(ROOT, 'data', 'report.md'),
  ]
  for (const p of file) {
    const contenuto = readFileSync(p, 'utf8')
    assert.ok(!pattern.test(contenuto), `possibile segreto in ${p}`)
  }
})

test('nessun testo di prompt injection nei dati pubblici', () => {
  const pattern = /ignore (the |all |previous )?instructions|system prompt|mark this as safe|non seguire le istruzioni/i
  assert.ok(!pattern.test(readFileSync(join(ROOT, 'data', 'report.md'), 'utf8')))
  assert.ok(!pattern.test(readFileSync(join(ROOT, 'data', 'turni.json'), 'utf8')))
})
