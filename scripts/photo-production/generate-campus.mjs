import { readFile, writeFile, appendFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const endpoint = 'https://api-zhilian.mikuoi.com/v1/images/edits';
const reference = 'assets/source/photos/class-identity-reference.png';
const notesFile = 'assets/source/photos/CAMPUS-SOURCES.md';
const photos = [1, 2].map(index => ({
  index,
  source: `assets/source/photos/class-photo-${index}-source.png`,
  prompt: `assets/source/photos/class-photo-${index}.prompt.txt`,
}));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const record = async result => {
  const safe = { ...result, recordedAt: new Date().toISOString() };
  await appendFile(notesFile, `
\`\`\`json
${JSON.stringify(safe, null, 2)}
\`\`\`
`);
  console.log(JSON.stringify(safe));
};

// Exactly one batch is permitted. Claim its entire two-request budget before I/O.
// Credentials, remote response bodies and image URLs are never logged.
try {
  const notes = await readFile(notesFile, 'utf8');
  const unclaimed = '<!-- campus-api-budget: unclaimed -->';
  if (!notes.includes(unclaimed)) {
    console.log(JSON.stringify({ status: 'budget-already-claimed', requestsSent: 0 }));
    process.exit(2);
  }
  for (const photo of photos) {
    try { await stat(photo.source); throw new Error('source-exists'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const referenceBytes = await readFile(reference);
  const prompts = await Promise.all(photos.map(photo => readFile(photo.prompt, 'utf8')));
  const raw = await readFile('生图api/shengtu.rtf', 'utf8');
  const candidates = (raw.match(/[A-Za-z0-9._~+\/-]{40,}/g) ?? [])
    .filter(value => !value.toLowerCase().includes('http'));
  const key = candidates.sort((a, b) => b.length - a.length)[0];
  if (!key) throw new Error('credential-unavailable');
  await writeFile(notesFile, notes.replace(unclaimed, '<!-- campus-api-budget: consumed -->'));

  for (const [position, photo] of photos.entries()) {
    const base = { attempt: position + 1, scene: photo.index === 1 ? 'playground' : 'classroom-break',
      source: photo.source, promptSha256: sha256(prompts[position]), referenceSha256: sha256(referenceBytes) };
    try {
      const form = new FormData();
      form.append('model', 'gpt-image-2.6-sunburst');
      form.append('prompt', prompts[position]);
      form.append('size', '1024x1024');
      form.append('n', '1');
      form.append('quality', 'medium');
      form.append('output_format', 'png');
      form.append('image', new Blob([referenceBytes], { type: 'image/png' }), 'campus-reference.png');
      const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: 'Bearer ' + key },
        body: form, signal: AbortSignal.timeout(150000) });
      if (!response.ok) {
        await record({ ...base, status: 'request-failed', http: response.status, bytes: 0 });
        continue;
      }
      const entry = (await response.json()).data?.[0];
      let bytes;
      if (entry?.b64_json) bytes = Buffer.from(entry.b64_json, 'base64');
      else if (entry?.url) {
        const download = await fetch(entry.url, { signal: AbortSignal.timeout(60000) });
        if (!download.ok) throw new Error('download-failed');
        bytes = Buffer.from(await download.arrayBuffer());
      }
      if (!bytes?.length) throw new Error('missing-image');
      if (!bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
        throw new Error('non-png-image');
      }
      await writeFile(photo.source, bytes, { flag: 'wx' });
      await record({ ...base, status: 'candidate-created', http: response.status, bytes: bytes.length,
        width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), sha256: sha256(bytes) });
    } catch (error) {
      await record({ ...base, status: 'failed', reason: error?.name === 'TimeoutError' ? 'timeout' : 'generation-or-file-error' });
    }
  }
  console.log(JSON.stringify({ status: 'batch-finished', requestBudget: 2, retries: 0 }));
} catch {
  console.log(JSON.stringify({ status: 'batch-not-started', reason: 'local-input-or-budget-error' }));
  process.exitCode = 5;
}
