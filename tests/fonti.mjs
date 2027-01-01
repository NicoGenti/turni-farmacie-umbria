// Test del monitoraggio fonti: server HTTP locale su 127.0.0.1, nessuna rete reale.
// Copre: checksum corrispondente -> exit 0; checksum divergente -> exit 1 con ::error;
// 404 -> exit 1; checksum null (baseline da fissare) -> exit 0 con ::warning.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'

const RADICE = new URL('..', import.meta.url).pathname
const SCRIPT = join(RADICE, 'scripts', 'controlla_fonti.mjs')

function hashDi(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

async function avviaServer(caso) {
  const server = createServer((req, res) => {
    if (caso === '404') {
      res.writeHead(404)
      res.end('not found')
      return
    }
    const buffer = Buffer.alloc(2048, caso === 'diverso' ? 1 : 7)
    res.writeHead(200, { 'content-type': 'application/pdf' })
    res.end(buffer)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, porta: server.address().port }
}

async function eseguiScript(baselinePath) {
  return new Promise((resolve) => {
    const figlio = spawn('node', [SCRIPT], {
      env: { ...process.env, FONTI_CHECKSUM_FILE: baselinePath },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    figlio.stdout.on('data', (d) => { stdout += d })
    figlio.stderr.on('data', (d) => { stderr += d })
    figlio.on('close', (code) => resolve({ code, stdout, stderr }))
  })
}

async function conFixture(caso, checksum, asserzioni) {
  const dir = mkdtempSync(join(tmpdir(), 'fonti-test-'))
  const baselinePath = join(dir, 'baseline.json')
  const { server, porta } = await avviaServer(caso)
  const url = `http://127.0.0.1:${porta}/fonte.pdf`
  writeFileSync(baselinePath, JSON.stringify({
    meta: { descrizione: 'test' },
    fonti: [{ nome: 'fonte-test', url, checksum }],
  }, null, 2) + '\n')
  try {
    const esito = await eseguiScript(baselinePath)
    asserzioni(esito)
  } finally {
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

test('checksum corrispondente: exit 0', async () => {
  const atteso = hashDi(Buffer.alloc(2048, 7))
  await conFixture('ok', atteso, ({ code, stdout }) => {
    assert.equal(code, 0, stdout)
    assert.match(stdout, /coerenti/)
  })
})

test('checksum divergente: exit 1 con ::error', async () => {
  // il server (caso 'diverso') serve byte a 1: la baseline pinata e' l'hash
  // dei byte a 7, quindi il checksum deve risultare non corrispondente
  const atteso = hashDi(Buffer.alloc(2048, 7))
  await conFixture('diverso', atteso, ({ code, stderr }) => {
    assert.equal(code, 1)
    assert.match(stderr, /::error::/)
    assert.match(stderr, /non corrispondente/)
  })
})

test('404: exit 1 con ::error', async () => {
  const atteso = hashDi(Buffer.alloc(2048, 7))
  await conFixture('404', atteso, ({ code, stderr }) => {
    assert.equal(code, 1)
    assert.match(stderr, /::error::/)
    assert.match(stderr, /404/)
  })
})

test('checksum null: exit 0 con ::warning (baseline da fissare)', async () => {
  await conFixture('ok', null, ({ code, stdout }) => {
    assert.equal(code, 0)
    assert.match(stdout, /::warning::/)
    assert.match(stdout, /non ancora fissato/)
  })
})
