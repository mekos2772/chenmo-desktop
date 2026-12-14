import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'https://api-zhilian.mikuoi.com/v1/images/generations';
const sourceRel = 'assets/source/themes/xp/bliss-source.png';

const absolute = relative => path.join(root, relative);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const emit = value => console.log(JSON.stringify(value));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const PROMPT = [
  'Ultra-realistic medium-format film landscape photograph of a sunlit rolling green hillside under a vivid clear blue sky, capturing the iconic bright, clean, serene atmosphere of classic early-2000s desktop nature photography.',
  'Composition: wide horizontal framing designed for a clean centered 4:3 crop. The lower half of the frame is filled by a sweeping, smoothly contoured rolling hill carpeted in lush, vibrant, freshly grown spring-green grass; the hillside rises gently on the left side and curves smoothly downward and across toward the right, revealing subtle natural sunlight-and-shadow undulations and authentic fine grass blade texture across the slope, with soft distant green hills barely visible along the low far-right horizon.',
  'The upper half of the frame is an expansive, crystal-clear, luminous cerulean and azure blue sky with a natural gradient from deeper blue above to slightly lighter sky blue near the horizon, dotted with several soft, fluffy, sunlit pure-white cumulus clouds and delicate wispy cirrus clouds floating naturally across the mid-upper sky.',
  'Lighting and photographic fidelity: crisp bright afternoon sunshine, vivid yet realistic natural daylight colors, clean optical sharpness from foreground grass to distant horizon, genuine 6x7 medium-format color film tonality and subtle natural depth of field.',
  'Strict exclusions: absolutely no people, no animals, no buildings, no barns, no fences, no roads, no utility poles, no power lines, no trees or shrubs obstructing the foreground or hilltop, no text, no watermarks, no borders, no surrealism, no CGI or painterly look, no heavy HDR halos.',
].join(' ');

const ATTEMPT_PLANS = [
  {
    attempt: 1,
    body: {
      model: 'gpt-image-2.6-sunburst',
      prompt: PROMPT,
      size: '1536x1024',
      quality: 'medium',
      output_format: 'png',
      n: 1,
    },
  },
  {
    attempt: 2,
    body: {
      model: 'gpt-image-2.6-sunburst',
      prompt: PROMPT,
      size: '1024x1024',
      quality: 'medium',
      output_format: 'png',
      n: 1,
    },
  },
];

function detectImageFormat(bytes) {
  if (!bytes || bytes.length < 24) return { kind: 'unknown' };
  if (
    bytes.length >= 33
    && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    && bytes.toString('ascii', 12, 16) === 'IHDR'
  ) {
    return {
      kind: 'png',
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
    };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { kind: 'jpeg' };
  }
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    return { kind: 'webp' };
  }
  return { kind: 'unknown' };
}

async function exists(relative) {
  try {
    await stat(absolute(relative));
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

// Credentials, Authorization headers, remote URLs, and raw response bodies are never logged or written to disk.
async function runAttempt(plan, key) {
  const startedMs = Date.now();
  const record = {
    attempt: plan.attempt,
    maxAttempts: ATTEMPT_PLANS.length,
    model: plan.body.model,
    size: plan.body.size,
    quality: plan.body.quality,
    outputFormat: plan.body.output_format,
    status: 'request-sending',
    apiHttp: null,
    downloadHttp: null,
    delivery: null,
    bytes: 0,
    elapsedMs: null,
  };

  let phase = 'request';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(plan.body),
      signal: AbortSignal.timeout(180000),
      redirect: 'error',
    });
    record.apiHttp = response.status;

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
        const download = await fetch(imageUrl, {
          signal: AbortSignal.timeout(60000),
          redirect: 'follow',
        });
        record.downloadHttp = download.status;
        if (!download.ok) {
          await download.body?.cancel();
          throw new Error('download-http-failed');
        }
        bytes = Buffer.from(await download.arrayBuffer());
        record.delivery = 'url-download';
      }

      phase = 'image-validation';
      const info = detectImageFormat(bytes);
      record.detectedFormat = info.kind;
      if (info.kind !== 'png') {
        throw new Error('non-png-image');
      }

      phase = 'source-save';
      await mkdir(path.dirname(absolute(sourceRel)), { recursive: true });
      await writeFile(absolute(sourceRel), bytes, { flag: 'wx' });
      record.status = 'candidate-created';
      record.source = sourceRel;
      record.bytes = bytes.length;
      record.width = info.width;
      record.height = info.height;
      record.sha256 = sha256(bytes);
    }
  } catch (error) {
    record.status = 'generation-failed';
    record.reason = error?.name === 'TimeoutError' ? 'timeout' : 'request-response-or-file-error';
    record.failedPhase = phase;
  }

  record.elapsedMs = Date.now() - startedMs;
  return record;
}

async function main() {
  if (await exists(sourceRel)) {
    emit({ status: 'already-exists', source: sourceRel, requestsSent: 0 });
    return;
  }

  const raw = await readFile(absolute('生图api/shengtu.rtf'), 'utf8');
  const candidates = (raw.match(/[A-Za-z0-9._~+\/-]{40,}/g) ?? [])
    .filter(value => !value.toLowerCase().includes('http'));
  const key = candidates.sort((a, b) => b.length - a.length)[0];
  if (!key) {
    emit({ status: 'credential-unavailable', requestsSent: 0 });
    process.exitCode = 2;
    return;
  }

  const promptSha256 = sha256(Buffer.from(PROMPT, 'utf8'));
  let requestsSent = 0;
  let succeeded = false;

  for (let i = 0; i < ATTEMPT_PLANS.length; i += 1) {
    const plan = ATTEMPT_PLANS[i];
    if (i > 0) {
      await sleep(3000);
    }
    requestsSent += 1;
    emit({
      status: 'attempt-starting',
      attempt: plan.attempt,
      size: plan.body.size,
      quality: plan.body.quality,
      promptSha256,
    });
    const record = await runAttempt(plan, key);
    emit(record);
    if (record.status === 'candidate-created') {
      succeeded = true;
      break;
    }
  }

  emit({
    status: succeeded ? 'finished-success' : 'finished-failed',
    requestsSent,
    maxAttempts: ATTEMPT_PLANS.length,
    promptSha256,
  });
  if (!succeeded) {
    process.exitCode = 3;
  }
}

main().catch(() => {
  emit({ status: 'local-error' });
  process.exitCode = 5;
});
