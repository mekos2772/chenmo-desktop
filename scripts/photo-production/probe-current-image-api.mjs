import { readFile } from 'node:fs/promises';
const raw = await readFile(new URL('../../生图api/shengtu.rtf', import.meta.url), 'utf8');
const key = raw.match(/sk-[A-Za-z0-9_-]+/)?.[0];
const base = raw.slice(raw.indexOf('https://')).split(String.fromCharCode(92))[0].trim();
try {
 const response = await fetch(base + '/models', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(20000), redirect: 'error' });
 console.log(JSON.stringify({ http: response.status }));
 if(response.ok) { const data = await response.json(); console.log(JSON.stringify({ models: data.data?.map(model => model.id).filter(id => /image|flux|gpt|gemini|seedream/i.test(id)) })); }
 else await response.body?.cancel();
} catch(error) { console.log(JSON.stringify({ error: error.name, code: error.cause?.code ?? 'unknown' })); process.exitCode=1; }
