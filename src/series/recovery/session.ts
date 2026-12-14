import type { Effect, Facts, StoryState } from '../core/types';
import { ENDING_EVIDENCE_KEYS, SESSION_DOCUMENT_PATH, WINDOWS_OLD_DOCS, canReadRecoveryFile, type EndingCommit } from './model';

export const question = '2008 年 03:11 蓝屏之后，你看见了什么？';
export const memory = '我记得蓝屏以后自己在桌前醒来，以为只是电脑故障。';
export const identity = '我在桌前醒了，你还在盘里。咱俩就这么分开了。';
const previousReply = '那时我没有在桌前醒来。我还留在那块 80G 外接盘里；之后你在桌前做什么，我看不见，除非你现在写给我。';
export const questionReply = '我没有醒。我还在那块 80G 外接盘里。\n有一会儿能看见文件名，一个一个往下走。\n你呢？你醒过来的时候在哪儿？';
export const memoryReply = '我也记得蓝屏。\n但我没有在桌前醒来，也没看见你醒来的那一刻。';
export const returnReply = '我能不能回去。';
export const externalReply = 'c9.session.external-reply';
const indentReply = (text:string) => text.replace(/^/gm, '　　');
export const photoReady = (facts: Facts) => facts['c9.originalOpened'] === true && facts['c9.reflectionSeen'] === true;
export const canIdentify = (facts: Facts) => photoReady(facts) && facts['c9.questionRead'] === true && facts['c9.memoryRead'] === true;
export const decisionReady = (state: StoryState) => state.chapter === 9 && !state.ending && state.volume.anchor === 'old' && ENDING_EVIDENCE_KEYS.every(key => state.facts[key] === true);

export function sessionPath(state: StoryState): string | undefined {
  if (state.ending) return;
  if (canReadRecoveryFile(state, 'unfinished-text')) return SESSION_DOCUMENT_PATH;
  const name = state.facts['c9.session.fileName'];
  if (state.facts['c9.session.filePresent'] && typeof name === 'string' && name) return `${WINDOWS_OLD_DOCS}\\${name}`;
}

export function respondTo(text: string, facts: Facts) {
  const value = text.normalize('NFKC').replace(/[\s，。；？！、,;.!?：:]/g, '');
  // Keep the two points of view separate. A bare conclusion, a quotation of
  // the reply, or two people in the opposite places do not make a comparison.
  const desk='(?:电脑桌|桌子|电脑|桌|屏幕|显示器)前';
  const waking=new RegExp(`我[^你我没未不]{0,17}(?:${desk}[^你我没未不]{0,4}醒|醒[^你我没未不]{0,7}${desk}|坐回${desk})`).test(value);
  const drive=/你[^你我没未不]{0,14}(?:在|进|困|留|关|锁|封)[^你我没未不]{0,8}盘(?:内|里|上|中)/.test(value);
  const different=/两段不同|经历不一样|记忆不同|经历不同|记忆不一样|不是同一|是两个|两个人|两个陈默|各自|分开了|替了你|顶替你|互换了|交换了|换了位置|你没[有能]?出来/.test(value);
  if (canIdentify(facts) && waking && drive && different && !/[?？]\s*$/.test(text)) return { kind:'identity', text:returnReply };
  if (/(?:蓝屏|0?311|三点十一|那天晚上|那天凌晨|那一晚)/.test(value) && /看见|看到|在哪|去哪|去了哪|发生|还记得什么|怎么了|怎么样了|记得什么/.test(value)) return {kind:'question', text:questionReply};
  if (waking && !/(?:吗|么|谁|是不是|难道)/.test(value) && !/[?？]\s*$/.test(text)) return { kind:'memory', text:memoryReply };
  if (value.includes('春天_花市jpg') && facts['c9.session.familyCopied'] === true) return {kind:'family',text:'她头发怎么这么白了。'};
  if (facts['c9.session.lastReplyKind']==='family' && /删|显老|拍完|不好看/.test(value))return {kind:'general',text:'这张先别删。'};
  if (/大勇.*(?:去找|挖|去过)|铁盒.*挖/.test(value)) return {kind:'box',text:'我不知道。\n那天早上你下楼了吗？'};
  if (/后来.*没.*问|没敢问|盒子.*装.*什么/.test(value))return {kind:'general',text:'红弹珠，两张游戏币，还有写了字的纸。\n我那时候总觉得埋起来就算保存好了。'};
  if (facts['c9.session.lastReplyKind']==='box' && /没|醒|睡|等|九点/.test(value)){
    if(facts['c2.missedMeeting'] && /等了|等到|已经走/.test(value)) return {kind:'general',text:'他连迟到五分钟都要跑的。\n让他等那么久。'};
    return {kind:'general',text:/没去|没约|说好了改天|没等/.test(value)?'还好他没白等。':'那他呢？他后来找你了吗？'};
  }
  if (facts['c9.session.lastReplyKind']==='looking' && /花市|退休|不上|早不|在家/.test(value))return {kind:'askPhoto',text:'我想看看她。'};
  if (/我找一下|找.*照片给你|给你找.*照/.test(value) || facts['c9.session.lastReplyKind']==='mother' && /十|岁|算一下|记不清/.test(value))return {kind:'looking',text:'她现在还上班吗？'};
  if (/爸妈|母亲/.test(value))return {kind:'mother',text:'我妈今年多大了？'};
  if (value==='没事了' && facts['c9.archive.clipInserted']===true)return {kind:'quote',text:'那句不是我写的。'};
  if (facts['c9.session.lastReplyKind']==='reflection' && /最?左边|左侧|蓝衣|蓝色|玻璃里|我背后|我后面|靠窗/.test(value)) {
    return {kind:'general',text:facts['c1.seat']?'靠窗的那个位置。\n我还跟大勇说，给我留着。':'靠窗的那个位置。\n我以前写作业，桌子就挨着窗户。'};
  }
  if (/椅子|空椅|空座|凳子/.test(value)) return {kind:'reflection',text:'你看见椅子了？\n在哪儿？'};
  if (/倒影|人影|影子|玻璃|合照|合影|六个人|五个人|照片里/.test(value)) {
    return {kind:'reflection',text:'我看不见你那边的照片。\n你站在哪儿？'};
  }
  if (/无介质|盘怎么|盘去哪|盘没了|盘空了|盘还在|盘找不到|找不到.*盘|为什么是0[Bb]/.test(value)) {
    return {kind:'general',text:'刚才有好一阵什么都没了。\n再看见字，就是你写的这些。'};
  }
  if (/你能看见什么|你看得到什么|看得见我吗|能看见我吗/.test(value)) return {kind:'general',text:'我看得见你写下来的字。\n你不写的时候，我就等。'};
  const answers: [RegExp,string][] = [
    [/有人能看|我在看这些记录/,'你看得见？'],[/看得见/,'别关。\n我不是说不能关。\n等一下。'],[/你是谁/,'陈默。'],[/^我也是$/,'我知道。'],
    [/大勇|盒子/,'盒子里也没什么值钱的。\n红弹珠，两张游戏币，还有写了字的纸。\n我那时候总觉得埋起来就算保存好了。'],
    [/杂物间|捉迷藏/,'门后来自己松了。\n我自己出来。他就在台阶边坐着等我。\n我不哭了，我们才一起回去。'],
    [/对不起/,'我知道你不知道。\n我也不知道该找谁。'],[/更新|不是我关/,'我看不到谁按的。\n我只知道后来没有了。'],
    [/现在才说/,'以前没有这么多字。\n有时候刚有一点，就又没了。'],[/坏文件/,'我试过写得像普通文件。\n后来又怕你不打开。'],
    [/不相信/,'我说的你也可以不信。'],[/那我是什么/,'我不知道。\n我只知道我没有出去。'],[/我就是我/,'那你这些年也不知道。'],
    [/她爱的是陈默/,'她认识我吗？'],[/喜欢的人|方晴|一起了/,'她知道吗？'],[/爸.*药/,'他以前不吃药。\n现在严重吗？'],
    [/透明袋/,'哪个透明袋？'],[/家里没什么事/,'她以前也这样说。'],
    [/假装做/,'我没说是假的。'],[/我不在了|我会去哪里/,'我知道不在是什么。'],[/没有轻松/,'我没说你轻松。\n我只是也想出去。'],
    [/恨我/,'有时候。\n更多时候没东西可以看，我也不知道该恨谁。'],[/回去以后/,'我不知道。\n先给我妈打个电话。'],[/我也想活/,'我也是。'],[/没想好/,'好。'],
  ];
  return {kind:'general',text:answers.find(([rule])=>rule.test(value))?.[1] ?? '嗯。'};
}

/** Only newly written text can address the current session. Old replies can
 * remain in the editable file without being treated as new questions. */
export function saveSession(state: StoryState, draft: string, prior: string, path: string): Effect | undefined {
  const f = state.facts;
  if (state.ending || state.chapter !== 9 || state.volume.anchor !== 'old' || f['c9.session.replyPending'] || Number(f['c9.session.revision'] ?? 0) > Number(f['c9.session.loadedRevision'] ?? 0)) return;
  if (draft === prior) return;
  const next = draft.trimEnd();
  const fresh = (draft.startsWith(prior) ? draft.slice(prior.length) : next).trim().split('\n').at(-1)?.trim();
  const n = Number(f['c9.session.revision'] ?? 0) + 1;
  // Deleting text, touching whitespace or proofreading an older paragraph
  // is a valid edit. It should not address a previous reply back to itself.
  if (!fresh || prior.includes(next) || (!draft.startsWith(prior) && prior.trimEnd().split('\n').at(-1)?.trim() === fresh)) {
    return {set:{'c9.session.document':draft,'c9.session.loadedText':draft,'c9.session.draft':draft,
      'c9.session.revision':n,'c9.session.loadedRevision':n,'c9.archive.clipInserted':false},
      log:'c9.session.saved',detail:`保存 ${path}。`,target:path,actor:'player'};
  }
  const answer = respondTo(fresh, f);
  const set: Facts = {
    'c9.session.document':draft, 'c9.session.loadedText':draft,'c9.session.draft':draft,
    'c9.session.revision':n,'c9.session.loadedRevision':n,'c9.session.replyPending':true,'c9.archive.clipInserted':false,
    ...(answer.kind==='identity'?{'c9.identitySaved':true,'c9.returnRead':false}:{}),
  };
  return {set, log:'c9.session.saved',detail:`保存 ${path}。新增文字：${fresh}`,target:path,actor:'player',schedule:[{
    id:externalReply, remaining:answer.kind==='identity'?2100:1350,
    effect:{ actor:'anomaly', ifFact:{key:'c9.session.replyPending',is:true},set:{
      'c9.session.document':`${draft}${draft.endsWith('\n')?'\n':'\n\n'}${indentReply(answer.text)}`, 'c9.session.revision':n+1,'c9.session.replyPending':false,
      'c9.session.lastReply':answer.text,'c9.session.lastReplyKind':answer.kind,
    },log:'c9.session.external-modification',detail:'文件已被外部修改。',target:path},
  }]};
}

export function readReply(facts: Facts): Facts | undefined {
  const n = Number(facts['c9.session.revision'] ?? 0);
  const document = facts['c9.session.document'];
  const kind = facts['c9.session.lastReplyKind'];
  if (typeof document !== 'string' || facts['c9.session.replyPending'] || n <= Number(facts['c9.session.loadedRevision'] ?? 0)) return;
  const endsWithReply = (line:string) => document.endsWith(indentReply(line)) || document.endsWith(line);
  return {
    'c9.session.loadedText':document,'c9.session.draft':document,'c9.session.loadedRevision':n,'c9.session.reloaded':true,
    ...(kind==='question' && (endsWithReply(questionReply)||endsWithReply(previousReply)) ? {'c9.questionRead':true}:{}),
    ...(kind==='memory' && endsWithReply(memoryReply) ? {'c9.memoryRead':true}:{}),
    ...(kind==='identity' && facts['c9.identitySaved'] && endsWithReply(returnReply) ? {'c9.returnRead':true}:{}),
  };
}

export function removeSession(): Facts {
  const fields = ['document','loadedText','loadedRevision','revision','replyPending','draft','draftBackup','closePrompt','filePresent','fileName','fileOpened','lastReply','lastReplyKind'];
  return {'c8.recovery.initialSessionText':null,'c9.archive.clipInserted':false,...Object.fromEntries(fields.map(key=>[`c9.session.${key}`,null]))};
}

export function finalAction(state:StoryState, choice:EndingCommit):Effect {
  if (!decisionReady(state) || state.facts['c9.confirming']!==choice) return {};
  const clean=choice==='clean';
  const filesInside=String(state.facts['c9.originalPath'] ?? '').startsWith('C:\\Windows.old\\');
  const set:Facts={...removeSession(),'c9.confirmedCommit':choice,'c9.confirming':null,'c8.storage.selected':[],
    'c8.oldRemovalRequested':false,'c9.cleanupRequested':false,'c9.session.familyCopied':false,'c9.session.inbox':false,
    ...(clean?{'c8.storage.freedMB':Number(state.facts['c8.storage.freedMB'] ?? 0)+42800,
      'c8.recovery.indexSnapshot':null,'c8.recovery.sessionSnapshot':null,'c8.recovery.sessionTextPresent':false,
      'c8.recovery.indexPresent':false,'c8.recovery.eventPresent':false,
      ...(filesInside?{'c9.originalAvailable':false,'c9.receivedFiles':[],'c9.originalPath':null}:{}),
    }:{}),
  };
  return { actor:'player',set,commit:choice,close:['ending-confirm','old-recovery','recovery-session','recovery-log'],cancel:[externalReply],
    log:'c9.ending.second-confirmation',detail:clean?'确认永久清理旧版本。':'确认恢复原始用户。',target:sessionPath(state) ?? WINDOWS_OLD_DOCS,
    ...(clean && state.online && !state.facts['c7.signedOut']? {schedule:[{id:'c9.dinner',remaining:1800,effect:{actor:'system',ifOnline:true,sound:'wechat',message:{thread:'wx.qing',from:'方晴',text:state.facts['c9.chat.argument']?'我自己先做一点。你回来再说。':'鸡蛋记得买，别又回来才想起来。'}}}]}:{}),
  };
}
