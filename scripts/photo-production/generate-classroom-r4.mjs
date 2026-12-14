import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'https://api-zhilian.mikuoi.com/v1/images/edits';
const source = 'assets/source/photos/class-photo-2-r4-source.png';
const runtime = 'public/assets/chapters/ch01/images/class-photo-2.jpg';
const reference = 'assets/source/photos/class-photo-1-source.png';
const promptFile = 'assets/source/photos/class-photo-2-r4.prompt.txt';
const notesFile = 'assets/source/photos/CLASSROOM-R4.md';
const absolute = relative => path.join(root, relative);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const emit = value => console.log(JSON.stringify(value));
const exists = async relative => {
  try { await stat(absolute(relative)); return true; }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
};

function notes(record) {
  return [
    '# CH1 教室生活照 R4：单次输入与构图调整',
    '',
    '状态：' + (record.status === 'candidate-created' ? '`placeholder`（PNG 候选，尚待实际视觉检查及 JPEG 导出）' : '`missing`') + '。请求预算 1；本文件在 POST 前以排他创建方式消耗本轮额度。存在本记录即拒绝新请求，失败或中断也不恢复额度。',
    '',
    '## 授权、来源与许可',
    '',
    '- 用户已明确授权一次新构图请求。本轮独立于已经耗尽的旧生产/重试批次，未运行旧脚本。唯一服务为本项目现有图像 edits 服务；没有新增服务或付款。',
    '- 作者/来源：项目方提供虚构人物与既有操场生成母图；R4 图像由项目现有图像服务生成，模型标识见安全记录。提示词与制作记录由本项目制作代理编写。参考更早人物来源及服务商用条款未重新核实。',
    '- licenseStatus: `pending`。技术候选不代表已获商用权，人物一致性与发行采用仍待项目方终审。',
    '- 唯一上传 image 是既有成功操场 PNG；已在请求前 read_image 查看，最左陈默、右邻阿凯。没有上传旧人物板或分别上传角色图。',
    '- 叙事 frame 日期固定为 `2008-05-28`（CH1 封版毕业照片文件夹日期）；人物仍为 2008 年18岁。以下 startedAt/finishedAt 是实际生产时间，绝非剧情/EXIF 日期。画面不加日期字样。',
    '',
    '## 方法与边界',
    '',
    '- Node 原生 FormData/fetch；single image，n=1；只允许一次 POST，不重试、无重定向、不换服务。请求上限 180000 ms；如 API 返回图像地址，仅允许一次 HTTPS GET 取本次结果，不输出地址。',
    '- 凭据只在 Node 内存中从本项目生图 RTF 解析；不输出正文、key、headers、response body 或远端 URLs。日志只输出白名单安全字段，不输出异常原文。',
    '- 新 prompt：左侧两名角色于旧木课桌边课间聊天，三位同学在背景，自然日光、普通校服、作业本、旧数码相机。没有全班7/8人或4:3画幅要求。',
    '- 母图若成功，保留服务实际返回完整 PNG。须 read_image 实际检查后，才可从 PNG 单次无裁切导出 runtime JPEG；失败不创建替代图、不把 missing 记为 ready。',
    '- 本脚本只可能写入此新记录与 R4 母 PNG；不会写旧素材、旧记录、src、manifest 或 runtime。',
    '',
    '## 安全运行记录',
    '',
    '```json',
    JSON.stringify(record, null, 2),
    '```',
    '',
  ].join('\n');
}

// Notes are the persistent one-shot ledger: creation consumes the only allowance.
// No automatic retry exists, including after a timeout or indeterminate result.
async function main() {
  if (await exists(runtime) || await exists(source)) {
    emit({ status: 'image-already-exists', requestsSent: 0 });
    process.exitCode = 2;
    return;
  }
  if (await exists(notesFile)) {
    emit({ status: 'r4-budget-consumed-or-unresolved', requestBudget: 1, requestsSent: 0 });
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
  if (!key) { emit({ status: 'credential-unavailable', requestsSent: 0 }); process.exitCode = 5; return; }

  const parameters = { model: 'gpt-image-2.6-sunburst', quality: 'medium', output_format: 'png', size: '1024x1024', n: '1' };
  const form = new FormData();
  for (const [name, value] of Object.entries(parameters)) form.append(name, value);
  form.append('prompt', prompt);
  form.append('image', new Blob([referenceBytes], { type: 'image/png' }), 'class-photo-1-source.png');
  const record = {
    attempt: 1, requestBudget: 1, requestsSent: 0, scene: 'classroom-break-r4',
    frameDate: '2008-05-28', licenseStatus: 'pending',
    service: 'existing-project-image-edits', source, runtime, prompt: promptFile, reference,
    parameters, imageFields: 1,
    promptBytes: Buffer.byteLength(prompt), promptSha256: sha256(prompt),
    referenceBytes: referenceBytes.length, referenceSha256: sha256(referenceBytes),
    scriptSha256: sha256(scriptBytes),
    status: 'request-sending', apiHttp: null, downloadHttp: null,
    startedAt: new Date().toISOString(), bytes: 0,
  };
  await writeFile(absolute(notesFile), notes(record), { flag: 'wx' });
  emit({ status: record.status, requestBudget: 1, imageFields: 1 });
  let phase = 'request';
  try {
    record.requestsSent = 1;
    const response = await fetch(endpoint, {
      method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form,
      signal: AbortSignal.timeout(180000), redirect: 'error',
    });
    record.apiHttp = response.status;
    record.httpReceivedAt = new Date().toISOString();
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
        const download = await fetch(imageUrl, { signal: AbortSignal.timeout(60000), redirect: 'error' });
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
  await writeFile(absolute(notesFile), notes(record));
  emit(record);
  emit({ status: 'single-attempt-finished', requestBudget: 1, requestsSent: 1 });
  if (record.status !== 'candidate-created') process.exitCode = 3;
}

main().catch(() => {
  emit({ status: 'local-input-or-ledger-error', note: 'Do not repeat the POST; inspect the R4 record.' });
  process.exitCode = 5;
});
