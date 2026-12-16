/**
 * npm run data:fetch
 * Baixa as fontes para scripts/data/raw/ (com data e hash SHA-256 em manifest.json).
 * Precisa de acesso à internet: rode no seu Mac. Depois: npm run data:build.
 */
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { RAW_DIR, today, writeJson } from './lib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { IAEA_RAW_FILE, IAEA_URL } from './sources/iaea';
import { PUBCHEM_RAW_FILE, PUBCHEM_URL } from './sources/pubchem';

const TARGETS = [
  { file: IAEA_RAW_FILE, url: IAEA_URL },
  { file: PUBCHEM_RAW_FILE, url: PUBCHEM_URL },
];

async function main() {
  mkdirSync(RAW_DIR, { recursive: true });
  const manifest: { file: string; url: string; accessedAt: string; sha256: string; bytes: number }[] = [];
  for (const t of TARGETS) {
    process.stdout.write(`Baixando ${t.url} … `);
    // A API da IAEA recusa pedidos sem User-Agent.
    const res = await fetch(t.url, { headers: { 'User-Agent': 'laboratorio-atomico-data-script/1.0' } });
    if (!res.ok) throw new Error(`Falha ao baixar ${t.url}: HTTP ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    writeFileSync(join(RAW_DIR, t.file), body);
    const sha256 = createHash('sha256').update(body).digest('hex');
    manifest.push({ file: t.file, url: t.url, accessedAt: today(), sha256, bytes: body.length });
    console.log(`ok (${(body.length / 1024).toFixed(0)} KB)`);
  }
  writeJson(join(RAW_DIR, 'manifest.json'), manifest);
  console.log('Pronto. Agora rode: npm run data:build && npm run data:validate');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
