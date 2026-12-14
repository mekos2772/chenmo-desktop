#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const database = 'chenmo-desktop-2008-2026';
const volumeId = 'USB-20080609-80G';
const transferAt = '2008-06-09T03:11:00+08:00';
const oldRoot = 'C:\\Windows.old';

// Playwright's structured-clone encoding for plain objects and arrays. Register
// each container before descending, since a reference can point to an ancestor.
function decode(value, refs = new Map()) {
  if (value === null || typeof value !== 'object') return value;
  if ('ref' in value) {
    if (!refs.has(value.ref)) throw Error('存档含无效引用');
    return refs.get(value.ref);
  }
  if (Array.isArray(value.a) || Array.isArray(value.o)) {
    const out = value.a ? [] : Object.create(null);
    if ('id' in value) {
      if (refs.has(value.id)) throw Error('存档含重复引用编号');
      refs.set(value.id, out);
    }
    if (value.a) {
      for (const item of value.a) out.push(decode(item, refs));
    } else {
      for (const { k, v } of value.o) out[k] = decode(v, refs);
    }
    return out;
  }
  if (value.v === 'null') return null;
  if (value.v === 'undefined') return undefined;
  for (const key of ['s', 'n', 'b']) if (key in value) return value[key];
  throw Error('无法解析游戏存档中的编码值');
}

// Only decode the game's active slot. Ignore cookies, localStorage, all other
// IndexedDB databases, and archived runs, even if they also have a current key.
export function readCheckpoint(path) {
  let storage;
  try {
    storage = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw Error(error instanceof SyntaxError ? 'JSON 格式错误' : `文件读取失败 (${error.code})`);
  }
  const matches = [];
  for (const origin of storage?.origins ?? []) {
    for (const db of origin.indexedDB ?? []) {
      if (db.name !== database) continue;
      for (const store of db.stores ?? []) {
        if (store.name !== 'slots') continue;
        for (const record of store.records ?? []) {
          if (record.key === 'current') matches.push({ origin: origin.origin, record });
        }
      }
    }
  }
  if (matches.length !== 1) throw Error(`需要唯一的 ${database}/slots/current，找到 ${matches.length} 个`);
  const { origin, record } = matches[0];
  const state = 'valueEncoded' in record ? decode(record.valueEncoded) : record.value;
  return { name: basename(path), origin, state };
}

function checkJournal({ chapter, events }, check) {
  let previous;
  for (const event of events) {
    const { seq, at } = event;
    const validTime = typeof at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(at)
      && Number.isFinite(Date.parse(at));
    check(validTime, `#${seq} 缺少有效时区或时间戳`);
    if (previous) {
      // CH1 drops focus/move events on import, preserving the original seq.
      check(seq > previous.seq && (event.chapter === 1 || seq === previous.seq + 1), `#${seq} 日志序号异常`);
      check(event.chapter >= previous.chapter, `#${seq} 章节倒退`);
      const rewind = Date.parse(previous.at) - Date.parse(at);
      if (validTime && rewind > 0) {
        check(false, `时钟回退 ${rewind / 1000} 秒，CH${previous.chapter} #${previous.seq} ${previous.at} → CH${event.chapter} #${seq} ${at}`);
      }
    }
    previous = event;
  }
  for (let ch = 1; ch <= chapter; ch++) {
    const rows = events.filter(e => e.chapter === ch);
    if (ch > 1) {
      check(rows[0]?.type === 'session.start' && rows[0].actor === 'system'
        && rows.filter(e => e.type === 'session.start').length === 1, `CH${ch} 缺少唯一开章记录`);
    }
    // CH6 also records the player's shutdown request as chapter.complete.
    const end = ch === 1 ? 'shutdown.ended' : 'chapter.complete';
    const completed = rows.filter(e => e.type === end && e.actor === 'system');
    check(completed.length === 1 && completed[0] === rows.at(-1), `CH${ch} 未以系统通关记录结束`);
  }
  const transfers = events.filter(e => e.type === 'xp.transfer');
  const migrations = events.filter(e => e.type === 'volume.migration');
  const [transfer] = transfers, [migration] = migrations;
  check(transfers.length === 1 && transfer.chapter === 2 && transfer.actor === 'anomaly'
    && transfer.target === volumeId && Date.parse(transfer.at) === Date.parse(transferAt), 'CH2 必须在 03:11 向指定卷唯一置换 xp.transfer');
  check(chapter < 7 ? migrations.length === 0 : migrations.length === 1 && migration.chapter === 7
    && migration.actor === 'anomaly' && migration.target === oldRoot, 'volume.migration 必须且只能发生在 CH7，目标为 Windows.old');
}

function checkFacts({ run, chapter, facts: f }, check) {
  const required = (ch, ...names) => {
    if (chapter >= ch) for (const name of names) check(f[`c${ch}.${name}`] === true, `缺少事实 c${ch}.${name}`);
  };
  check(Number.isSafeInteger(f['c1.savedAt']) && run === `run-${f['c1.savedAt']}`, 'run 与 CH1 存档交接不符');
  check(typeof f['c1.diaryAvailable'] === 'boolean' && (!f['c1.diaryAvailable'] || typeof f['c1.diary'] === 'string'), 'CH1 日记状态缺失');
  required(2, 'takeover_committed', 'morning');
  check(f['c2.takeover_at'] === transferAt && f['c2.controller_before'] === 'original_chenmo'
    && f['c2.controller_after'] === 'later_chenmo', 'CH2 置换时间或控制权记录有误');
  if (chapter >= 3) check(f['c3.word.saved'] || f['c3.viewer.checked'] || f['c3.viewer.localOpened']
    || f['c3.aero.seen'] || f['c3.remoteRequested'], 'CH3 缺少照片或纪念册进展');
  if (chapter >= 4) check(f['c4.morning'] || (f['c4.installed'] && f['c4.followup'])
    || ((f['c4.warning'] || f['c4.ejectSeen']) && f['c4.name'] && (f['c4.copyChecked'] || f['c4.stopTonight'] || !f['c4.contacted'])), 'CH4 缺少排查或重启收尾');
  required(5, 'crashed', 'recycled');
  if (chapter >= 5) {
    for (const n of [1, 2]) {
      check(f[`c5.ch4Screenshot${n}`] === !!f[`c4.capture${n}`] && f[`c5.ch4Received${n}`] === !!f[`c4.received${n}`], `CH4→5 截图 ${n} 交接不符`);
    }
    check(f['c5.ch4Restarted'] === !!f['c4.installed'], 'CH4→5 重启记录不符');
  }
  required(6, 'yearAsked', 'yearKnown');
  if (chapter >= 6) check(f['c6.phase'] === 'june26' && Array.isArray(f['c6.archived']) && f['c6.archived'].includes('IMG_6086.jpg'), 'CH6 缺少晚霞归档');
  required(7, 'format99', 'maintenance', 'reboot', 'lock');
  if (chapter >= 7) check(f['c7.upgradePercent'] === 100 && typeof f['c7.rescued'] === 'boolean', 'CH7 升级或照片抢救状态缺失');
  if (chapter >= 8) check(f['c8.cameraFound'] === true || f['c8.contentCheckRequested'] === true, 'CH8 缺少相机或内容核查记录');
  required(9, 'originalReceived', 'originalOpened', 'reflectionSeen', 'questionRead', 'memoryRead', 'identitySaved', 'returnRead');
}

// Check the regression route's epilogue, including delivery to the correct
// conversation. A quote elsewhere or a message before commit is not a reply.
const replies = [
  { branch: 'restore', thread: 'wx.qing', from: '方晴', texts: ['好。那我等会儿再找你。', '那先不用说。你人没事就行。'] },
  { branch: 'restore', thread: 'wx.mom', from: '妈妈', texts: ['嗯？', '怎么了？'] },
  { branch: 'clean', thread: 'wx.qing', from: '方晴', texts: ['鸡蛋记得买，别又回来才想起来。', '我自己先做一点。你回来再说。'] },
];

function checkEnding({ chapter, ending, events, facts, threads }, check) {
  const commits = events.filter(e => e.type === 'recovery.clean' || e.type === 'recovery.restore');
  const confirmations = events.filter(e => e.type === 'c9.ending.second-confirmation');
  if (chapter < 9) {
    check(!ending && !facts['c9.confirmedCommit'] && !commits.length && !confirmations.length, '接力档提前出现最终提交');
    return;
  }
  check(facts['c9.confirmedCommit'] === ending && facts['c9.confirming'] === null, 'CH9 结局与最终确认事实不符');
  const [commit] = commits, [confirmation] = confirmations;
  check(commits.length === 1 && commit.chapter === 9 && commit.actor === 'player'
    && commit.type === `recovery.${ending}` && commit.target === oldRoot, 'CH9 必须仅有一次与结局相符的玩家提交');
  if (!commit) return;
  check(events.some(e => e.chapter === 9 && e.type === 'c9.ending.first-confirmation' && e.actor === 'player' && e.seq < commit.seq)
    && confirmations.length === 1 && confirmation.actor === 'player' && confirmation.seq === commit.seq + 1, 'CH9 缺少有序的双重确认');
  const after = events.filter(e => e.seq > commit.seq);
  for (const { branch, thread, from, texts } of replies) {
    const messages = threads[thread]?.messages ?? [];
    const received = after.filter(e => e.type === 'message.received' && e.target === thread && texts.includes(e.detail));
    const saved = messages.filter(m => m?.actor === 'system' && Date.parse(m.at) >= Date.parse(commit.at) && texts.includes(m.text));
    if (ending !== branch) {
      check(!received.length && !saved.length, `CH9 串入 ${branch} 分支的${from}回复`);
      continue;
    }
    check(received.some(e => e.actor === 'system'
      && saved.some(m => m.from === from && m.at === e.at && m.text === e.detail)
      && (branch === 'clean' || after.some(sent => sent.type === 'message.sent' && sent.target === thread && sent.actor === 'player' && sent.seq < e.seq))),
      `CH9 ${branch} 分支缺少${from}的独立回复或日志与聊天记录不符`);
  }
}

function validateShape({ origin, state: s }) {
  return typeof origin === 'string' && origin.length > 0 && s?.schema === 1 && typeof s.run === 'string'
    && Number.isSafeInteger(s.revision) && Number.isInteger(s.chapter) && s.chapter >= 2 && s.chapter <= 9
    && s.volume && s.facts && s.threads && Array.isArray(s.queue) && Array.isArray(s.events)
    && s.events.every(e => Number.isSafeInteger(e?.seq) && e.seq > 0 && Number.isInteger(e.chapter)
      && e.chapter >= 1 && e.chapter <= s.chapter && typeof e.at === 'string')
    && ['wx.qing', 'wx.mom'].every(key => !s.threads[key] || Array.isArray(s.threads[key].messages));
}

// Direct JSON may omit undefined fields. Compare the journal's data, independent
// of optional fields, object prototypes and Playwright's encoding choices.
function history(state, through) {
  return state.events.filter(e => e.chapter <= through)
    .map(e => [e.seq, e.chapter, e.at, e.type, e.actor, e.detail, e.target]);
}

export function verifyContinuity(checkpoints) {
  const errors = [];
  for (const slot of checkpoints) if (!validateShape(slot)) errors.push(`${slot.name} 游戏存档结构异常`);
  if (errors.length) return errors;
  const [first, second, ...relays] = checkpoints;
  if (!first || !second) return ['需要两个第九章结局存档'];
  const endings = [first, second].map(({ state }) => state.ending);
  if (!endings.includes('clean') || !endings.includes('restore')) errors.push('前两个存档必须分别是 clean 和 restore 结局');
  let lastChapter = 1, lastRevision = 0;
  for (const slot of [...relays, first, second]) {
    const check = (ok, error) => { if (!ok) errors.push(`${slot.name} ${error}`); };
    const { origin, state: s } = slot;
    const { chapter, volume } = s;
    const final = slot === first || slot === second;
    check(origin === first.origin && s.run === first.state.run, '来源或 run 不一致');
    check(final ? chapter === 9 : chapter < 9 && chapter > lastChapter, '先传两个 CH9 结局，再按顺序传 CH2–8 通关档');
    check(s.finished === true && s.queue.length === 0, `CH${chapter} 尚未完成或有待执行事件`);
    check(s.revision > lastRevision, '存档版本号未递增');
    if (!final) { lastChapter = chapter; lastRevision = s.revision; }
    const anchor = chapter < 7 ? 'disk' : chapter < 9 ? 'old' : s.ending === 'clean' ? 'gone' : 'restored';
    check(volume.id === volumeId && volume.label === first.state.volume.label, `卷号应为 ${volumeId} 且卷标保持一致`);
    check(volume.anchor === anchor && (chapter < 7 || volume.connected === false), `卷锚点应为 ${anchor}，迁移后不得重连`);
    checkJournal(s, check);
    checkFacts(s, check);
    checkEnding(s, check);
    if (slot !== first) {
      const through = Math.min(8, chapter);
      check(isDeepStrictEqual(history(s, through), history(first.state, through)), `与首档的 CH1–${through} 日志前缀不同`);
      for (const key of ['c1.diaryAvailable', 'c1.diary', 'c1.chairStage', 'c7.rescued']) {
        if (chapter >= 7 || key.startsWith('c1.')) check(s.facts[key] === first.state.facts[key], `跨章事实 ${key} 不一致`);
      }
    }
  }
  return errors;
}

const usage = `用法  node scripts/series/verify-continuity.mjs <结局 A.json> <结局 B.json> [接力档 ...]
两个结局可互换。可选的 CH2–8 通关档按章递增，可跳章。裸档名相对第一个结局的目录，可省略 .json。
需要完整日志和回信。恢复后联系方晴、妈妈，清理后等方晴的晚饭消息。只读核验，结果输出至终端。`;

function main(args) {
  if (args.includes('--help') || args.includes('-h')) { console.log(usage); return 0; }
  if (args.length < 2) { console.error(usage); return 2; }
  const checkpoints = [];
  for (const [index, arg] of args.entries()) {
    const path = index >= 2 && basename(arg) === arg ? resolve(dirname(args[0]), arg.endsWith('.json') ? arg : `${arg}.json`) : arg;
    try {
      checkpoints.push(readCheckpoint(path));
    } catch (error) {
      console.error(`${basename(path)} ${error.message}`);
      return 2;
    }
  }
  const errors = verifyContinuity(checkpoints);
  if (errors.length) {
    for (const error of errors) console.error(`FAIL ${error}`);
    return 1;
  }
  console.log(`PASS 同源同 run，${volumeId}，CH1–9 通关，唯一置换与迁移，日志单调，关键事实和双结局回复一致`);
  for (const { name, state } of checkpoints) console.log(`${name} CH${state.chapter} ${state.ending ?? '接力'} ${state.events.length} 条日志`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
