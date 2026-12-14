import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../../', import.meta.url);
const scene = process.argv[2];
if (!['intrusion', 'replacement', 'closeup'].includes(scene)) throw new Error('Unknown scene');
const out = new URL('artifacts/visual-story-r14/chenmo-' + scene + '.png', root);
const ledger = new URL('artifacts/visual-story-r14/' + scene + '-request-current.json', root);
const promptPath = new URL('artifacts/visual-story-r14/chenmo-' + scene + '.prompt.txt', root);
const referencePath = new URL(scene === 'closeup' ? 'artifacts/visual-story-r14/chenmo-reference-compact.png' : '要求/assets/source/characters/chenmo-2008-reference.png', root);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function exists(url) { try { await stat(url); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } }
async function main() {
  if (await exists(out) || await exists(ledger)) { console.log(JSON.stringify({ scene, status: 'already-attempted' })); return; }
  const raw = await readFile(new URL('生图api/shengtu.rtf', root), 'utf8');
  const key = raw.match(/sk-[A-Za-z0-9_-]+/)?.[0];
  const base = raw.slice(raw.indexOf('https://')).split(String.fromCharCode(92))[0].trim();
  if (!key) throw new Error('credential-unavailable');
  const prompt = await readFile(promptPath, 'utf8');
  const reference = await readFile(referencePath);
  const meta = { scene, service: 'existing-project-image-edits', model: 'gpt-image-2.6-sunburst', promptSha256: hash(prompt), referenceSha256: hash(reference), status: 'sending', createdAt: new Date().toISOString() };
  await writeFile(ledger, JSON.stringify(meta, null, 2), { flag: 'wx' });
  const form = new FormData();
  for (const [name, value] of Object.entries({ model: meta.model, prompt, n: '1', quality: scene === 'closeup' ? 'low' : 'medium', size: scene === 'closeup' ? '1024x1024' : '1536x1024', output_format: 'png' })) form.append(name, value);
  form.append('image', new Blob([reference], { type: 'image/png' }), 'fictional-chenmo-reference.png');
  try {
    const response = await fetch(base + '/images/edits', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form, signal: AbortSignal.timeout(420000), redirect: 'error' });
    meta.http = response.status;
    if (!response.ok) { await response.body?.cancel(); throw new Error('http-failed'); }
    const entry = (await response.json()).data?.[0];
    let bytes;
    if (entry?.b64_json) bytes = Buffer.from(entry.b64_json, 'base64');
    else if (entry?.url) {
      const url = new URL(entry.url); if (url.protocol !== 'https:') throw new Error('download-protocol');
      const image = await fetch(url, { signal: AbortSignal.timeout(60000), redirect: 'error' });
      if (!image.ok) throw new Error('download-failed');
      bytes = Buffer.from(await image.arrayBuffer());
    }
    if (!bytes || !bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw new Error('invalid-image');
    await writeFile(out, bytes, { flag: 'wx' });
    Object.assign(meta, { status: 'candidate-created', bytes: bytes.length, sha256: hash(bytes), width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) });
  } catch (error) { meta.status = 'failed'; meta.reason = error.name === 'TimeoutError' ? 'timeout' : 'request-or-output-failed'; process.exitCode = 1; }
  meta.finishedAt = new Date().toISOString();
  await writeFile(ledger, JSON.stringify(meta, null, 2));
  console.log(JSON.stringify(meta));
}
main().catch(() => { console.log(JSON.stringify({ scene, status: 'setup-failed' })); process.exitCode = 1; });
