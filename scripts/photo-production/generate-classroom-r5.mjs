import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'https://api-zhilian.mikuoi.com/v1/images/edits';
const source = 'assets/source/photos/class-photo-2-r5-source.png';
const runtime = 'public/assets/chapters/ch01/images/class-photo-2.jpg';
const reference = 'assets/source/photos/class-identity-reference-r5-512x256.png';
const promptFile = 'assets/source/photos/class-photo-2-r5.prompt.txt';
const ledgerFile = 'assets/source/photos/class-photo-2-r5-attempts.json';

const absolute = relative => path.join(root, relative);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const emit = value => console.log(JSON.stringify(value));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const exists = async relative => {
  try {
    await stat(absolute(relative));
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
};

// Hard-capped at 2 attempts: Attempt 1 uses quality='medium', Attempt 2 (only on 524/5xx/timeout) uses quality='low'.
// Credentials, headers, remote URLs, and raw response bodies are never logged or persisted.
const ATTEMPT_PLANS = [
  { attempt: 1, quality: 'medium', size: '1024x1024', output_format: 'png', model: 'gpt-image-2.6-sunburst', n: '1' },
  { attempt: 2, quality: 'low', size: '1024x1024', output_format: 'png', model: 'gpt-image-2.6-sunburst', n: '1' },
];

async function runAttempt(plan, key, prompt, referenceBytes, meta) {
  const startedMs = Date.now();
  const record = {
    attempt: plan.attempt,
    maxAttempts: ATTEMPT_PLANS.length,
    scene: 'classroom-break-r5',
    frameDate: '2008-05-28',
    licenseStatus: 'project-original-pending-review',
    service: 'existing-project-image-edits',
    source,
    runtime,
    prompt: promptFile,
    reference,
    parameters: {
      model: plan.model,
      quality: plan.quality,
      output_format: plan.output_format,
      size: plan.size,
      n: plan.n,
    },
    imageFields: 1,
    promptBytes: meta.promptBytes,
    promptSha256: meta.promptSha256,
    referenceBytes: meta.referenceBytes,
    referenceSha256: meta.referenceSha256,
    scriptSha256: meta.scriptSha256,
    status: 'request-sending',
    apiHttp: null,
    downloadHttp: null,
    delivery: null,
    startedAt: new Date(startedMs).toISOString(),
    httpReceivedAt: null,
    finishedAt: null,
    elapsedMs: null,
    bytes: 0,
  };

  const form = new FormData();
  form.append('model', plan.model);
  form.append('prompt', prompt);
  form.append('size', plan.size);
  form.append('n', plan.n);
  form.append('quality', plan.quality);
  form.append('output_format', plan.output_format);
  form.append('image', new Blob([referenceBytes], { type: 'image/png' }), 'class-reference-compact.png');

  let phase = 'request';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key },
      body: form,
      signal: AbortSignal.timeout(180000),
      redirect: 'error',
    });
    record.apiHttp = response.status;
    record.httpReceivedAt = new Date().toISOString();

    if (!response.ok) {
      record.status = 'request-failed';
      record.reason = 'http-non-success';
      await response.body?.cancel();
    } else {
      phase = 'response-json';
      const payload = await response.json();
      const entry = payload?.data?.[0];
      let bytes;
      if (typeof entry?.b64_json === 'string') {
        bytes = Buffer.from(entry.b64_json, 'base64');
        record.delivery = 'base64';
      } else if (typeof entry?.url === 'string') {
        phase = 'image-download';
        const imageUrl = new URL(entry.url);
        if (imageUrl.protocol !== 'https:') throw new Error('non-https-download');
        const download = await fetch(imageUrl, { signal: AbortSignal.timeout(60000), redirect: 'error' });
        record.downloadHttp = download.status;
        if (!download.ok) {
          await download.body?.cancel();
          throw new Error('download-http-failed');
        }
        bytes = Buffer.from(await download.arrayBuffer());
        record.delivery = 'url-download';
      }
      phase = 'png-validation';
      const isPng = Boolean(
        bytes
        && bytes.length >= 33
        && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        && bytes.toString('ascii', 12, 16) === 'IHDR',
      );
      if (!isPng) {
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
  record.elapsedMs = Date.now() - startedMs;
  return record;
}

async function main() {
  if (await exists(runtime) || await exists(source)) {
    emit({ status: 'image-already-exists', requestsSent: 0 });
    process.exitCode = 2;
    return;
  }
  if (await exists(ledgerFile)) {
    emit({ status: 'r5-budget-already-claimed', maxAttempts: ATTEMPT_PLANS.length, requestsSent: 0 });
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
  if (!key) {
    emit({ status: 'credential-unavailable', requestsSent: 0 });
    process.exitCode = 5;
    return;
  }

  const meta = {
    promptBytes: Buffer.byteLength(prompt),
    promptSha256: sha256(prompt),
    referenceBytes: referenceBytes.length,
    referenceSha256: sha256(referenceBytes),
    scriptSha256: sha256(scriptBytes),
  };

  const ledger = {
    batch: 'classroom-r5',
    maxAttempts: ATTEMPT_PLANS.length,
    requestsSent: 0,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    finalStatus: 'in-progress',
    attempts: [],
  };
  await writeFile(absolute(ledgerFile), JSON.stringify(ledger, null, 2) + '\n', { flag: 'wx' });

  for (let i = 0; i < ATTEMPT_PLANS.length; i += 1) {
    const plan = ATTEMPT_PLANS[i];
    if (i > 0) {
      await sleep(8000);
    }
    emit({ status: 'attempt-starting', attempt: plan.attempt, quality: plan.quality, referenceBytes: meta.referenceBytes });
    ledger.requestsSent += 1;
    const record = await runAttempt(plan, key, prompt, referenceBytes, meta);
    ledger.attempts.push(record);
    emit(record);
    await writeFile(absolute(ledgerFile), JSON.stringify(ledger, null, 2) + '\n');

    if (record.status === 'candidate-created') {
      ledger.finalStatus = 'candidate-created';
      break;
    }
    const retryable = record.apiHttp === 524 || (typeof record.apiHttp === 'number' && record.apiHttp >= 500) || record.reason === 'timeout';
    if (!retryable) {
      ledger.finalStatus = 'failed-non-retryable';
      break;
    }
  }

  if (ledger.finalStatus === 'in-progress') {
    ledger.finalStatus = 'all-attempts-failed';
  }
  ledger.finishedAt = new Date().toISOString();
  await writeFile(absolute(ledgerFile), JSON.stringify(ledger, null, 2) + '\n');
  emit({ status: 'batch-finished', finalStatus: ledger.finalStatus, requestsSent: ledger.requestsSent, maxAttempts: ATTEMPT_PLANS.length });

  if (ledger.finalStatus !== 'candidate-created') {
    process.exitCode = 3;
  }
}

main().catch(() => {
  emit({ status: 'local-input-or-ledger-error' });
  process.exitCode = 5;
});
