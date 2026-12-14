import { readFile, writeFile, appendFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'https://api-zhilian.mikuoi.com/v1/images/edits';
const source = 'assets/source/photos/class-photo-2-source.png';
const runtime = 'public/assets/chapters/ch01/images/class-photo-2.jpg';
const reference = 'assets/source/photos/class-identity-reference.png';
const promptFile = 'assets/source/photos/class-photo-2-retry.prompt.txt';
const notesFile = 'assets/source/photos/CLASSROOM-RETRY.md';
const absolute = relative => path.join(root, relative);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const terminalFailure = new Set(['request-failed', 'generation-failed']);
const exists = async relative => {
  try { await stat(absolute(relative)); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
};
const emit = value => console.log(JSON.stringify(value));
const attemptFile = number => 'assets/source/photos/class-photo-2-retry-attempt-' + number + '.json';
const persist = async (file, record, exclusive = false) => {
  await writeFile(absolute(file), JSON.stringify(record, null, 2) + '\n', exclusive ? { flag: 'wx' } : {});
};

// One invocation sends at most one POST. An exclusive ledger entry consumes
// a request BEFORE the network call; unresolved requests prohibit further runs.
// No credentials, remote headers, bodies or download URLs are ever logged.
async function main() {
  if (await exists(source) || await exists(runtime)) {
    emit({ status: 'image-already-exists', requestsSent: 0 });
    process.exitCode = 2;
    return;
  }
  let next = 0;
  for (let number = 1; number <= 2; number += 1) {
    const file = attemptFile(number);
    if (!await exists(file)) { next = number; break; }
    const previous = JSON.parse(await readFile(absolute(file), 'utf8'));
    if (!terminalFailure.has(previous.status)) {
      emit({ status: 'previous-attempt-unresolved-or-successful', attempt: number, requestsSent: 0 });
      process.exitCode = 2;
      return;
    }
  }
  if (!next) {
    emit({ status: 'request-budget-exhausted', requestBudget: 2, requestsSent: 0 });
    process.exitCode = 2;
    return;
  }
  const referenceBytes = await readFile(absolute(reference));
  const prompt = await readFile(absolute(promptFile), 'utf8');
  const scriptBytes = await readFile(fileURLToPath(import.meta.url));
  const raw = await readFile(absolute('生图api/shengtu.rtf'), 'utf8');
  const candidates = (raw.match(/[A-Za-z0-9._~+\/-]{40,}/g) ?? [])
    .filter(value => !value.toLowerCase().includes('http'));
  const key = candidates.sort((a, b) => b.length - a.length)[0];
  if (!key) throw new Error('credential-unavailable');

  const form = new FormData();
  const parameters = { model: 'gpt-image-2.6-sunburst', size: '1024x1024', n: '1', quality: 'medium', output_format: 'png' };
  for (const [name, value] of Object.entries(parameters)) form.append(name, value);
  form.append('prompt', prompt);
  form.append('image', new Blob([referenceBytes], { type: 'image/png' }), 'class-identity-reference.png');
  const file = attemptFile(next);
  const record = {
    attempt: next, requestBudget: 2, scene: 'classroom-break', endpoint,
    source, prompt: promptFile, reference, parameters, imageFields: 1,
    promptBytes: Buffer.byteLength(prompt), promptSha256: sha256(prompt),
    referenceBytes: referenceBytes.length, referenceSha256: sha256(referenceBytes),
    scriptSha256: sha256(scriptBytes),
    status: 'request-sending', apiHttp: null, downloadHttp: null,
    startedAt: new Date().toISOString(), bytes: 0,
  };
  await persist(file, record, true);
  emit({ status: record.status, attempt: next, requestBudget: 2 });
  let phase = 'request';
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: { Authorization: 'Bearer ' + key },
      body: form, signal: AbortSignal.timeout(180000), redirect: 'error',
    });
    record.apiHttp = response.status;
    record.httpReceivedAt = new Date().toISOString();
    await persist(file, record);
    if (!response.ok) {
      record.status = 'request-failed';
      record.reason = 'http-non-success';
      await response.body?.cancel();
    } else {
      phase = 'response-json';
      const entry = (await response.json()).data?.[0];
      let bytes;
      if (typeof entry?.b64_json === 'string') {
        bytes = Buffer.from(entry.b64_json, 'base64');
        record.delivery = 'base64';
      } else if (typeof entry?.url === 'string') {
        phase = 'image-download';
        const imageUrl = new URL(entry.url);
        if (imageUrl.protocol !== 'https:') throw new Error('non-https-download');
        const download = await fetch(imageUrl, { signal: AbortSignal.timeout(60000) });
        record.downloadHttp = download.status;
        if (!download.ok) { await download.body?.cancel(); throw new Error('download-http-failed'); }
        bytes = Buffer.from(await download.arrayBuffer());
        record.delivery = 'url-download';
      }
      phase = 'png-validation';
      if (!bytes || bytes.length < 33 || !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || bytes.toString('ascii', 12, 16) !== 'IHDR') {
        throw new Error('missing-or-invalid-png');
      }
      phase = 'source-save';
      await writeFile(absolute(source), bytes, { flag: 'wx' });
      record.status = 'candidate-created';
      record.bytes = bytes.length;
      record.width = bytes.readUInt32BE(16);
      record.height = bytes.readUInt32BE(20);
      record.sha256 = sha256(bytes);
    }
  } catch (error) {
    record.status = 'generation-failed';
    record.reason = error?.name === 'TimeoutError' ? 'timeout' : 'request-response-or-file-error';
    record.failedPhase = phase;
  }
  record.finishedAt = new Date().toISOString();
  await persist(file, record);
  await appendFile(absolute(notesFile), '\n\n```json\n' + JSON.stringify(record, null, 2) + '\n```\n');
  emit(record);
  emit({ status: 'single-attempt-finished', requestsSent: 1, requestBudget: 2, attempt: next });
  if (record.status !== 'candidate-created') process.exitCode = 3;
}

main().catch(() => {
  emit({ status: 'local-input-ledger-or-recording-error', note: 'Inspect the attempt ledger before any further invocation.' });
  process.exitCode = 5;
});
