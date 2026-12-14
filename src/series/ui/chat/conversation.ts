import type { Effect, Message, Sound, StoryState, Timed } from '../../core/types';
import type { ChatProps, Contact, Phrase } from '../contracts';

const asArray = <T,>(value?: T | T[]): T[] => value === undefined ? [] : Array.isArray(value) ? value : [value];
export const isMine = (message: Message) => message.from === '我' || message.from === '陈默';
export const isGroup = (contact: Contact) => /(?:^|\.)(class|group)$/.test(contact.thread) || /班$|群/.test(contact.name);
export const labelOf = (choice: string | Phrase) => typeof choice === 'string' ? choice : choice.text;

/** Saves use UTC and chapters use local offsets. Compare full timestamps on a
 * new array. Stable sort preserves both sources' order within the same second. */
export function timeline(thread: string, history: ChatProps['history'], messages: Message[]) {
  const archived: Message[] = (history ?? []).map((m,i) => ({ ...m, id:`archive-${thread}-${i}`, at:m.at ?? '', actor:'system' }));
  return [...archived,...messages].map(message => {
    const at = Date.parse(message.at);
    return { message, key: Number.isFinite(at) ? at : -Infinity };
  }).sort((a,b) => a.key - b.key).map(row => row.message);
}

/** The editor owns its draft. Other effects, including chapter timers, are
 * composed into the same transaction so a save always sees a complete send. */
export function mergeEffects(first: Effect, second?: Effect | void): Effect {
  if (!second) return first;
  const merged: Effect = { ...first, ...second };
  if (first.draft) merged.draft = first.draft;
  if (first.set && second.set) merged.set = { ...first.set, ...second.set };
  if (first.message && second.message) merged.message = [...asArray(first.message), ...asArray(second.message)];
  if (first.schedule && second.schedule) merged.schedule = [...first.schedule, ...second.schedule];
  if (first.open && second.open) merged.open = [...asArray(first.open), ...asArray(second.open)];
  if (first.close && second.close) merged.close = [...asArray(first.close), ...asArray(second.close)];
  if (first.cancel && second.cancel) merged.cancel = [...first.cancel, ...second.cancel];
  return merged;
}

function comparable(text: string) {
  const normalized = text.normalize('NFKC').trim().toLowerCase();
  // A lone punctuation mark can itself be a scripted response. Never turn
  // every punctuation-only message into the same empty key.
  return normalized.replace(/[\s，。、,.!?;:！？；：…“”‘’「」『』"'~～]+/gu, '') || normalized;
}

export function matchPhrase(choices: (string | Phrase)[], text: string) {
  const key = comparable(text);
  return choices.find((choice): choice is Phrase => typeof choice !== 'string' &&
    [choice.text, ...(choice.aliases ?? [])].some(alias => comparable(alias) === key));
}

function replyDuration(text: string) {
  let ms = 650;
  for (const char of text) ms += /[，。！？；：,.!?;:…]/.test(char) ? 260 : /[\da-z\s]/i.test(char) ? 85 : 175;
  return Math.min(7300, Math.max(1500, ms));
}

export function outgoing(state: StoryState, contact: Contact, text: string, sound: Sound, phrase?: Phrase): Effect {
  const { thread } = contact;
  const id = `${state.run}-${thread}-${state.revision + 1}`;
  const replies = asArray(phrase?.reply).filter(line => line.trim());
  const group = isGroup(contact);
  const lastSender = group && state.threads[thread]?.messages.slice().reverse().find(m => !isMine(m))?.from;
  let remaining = 0;
  const schedule: Timed[] = replies.map((line, index) => {
    const prefix = /^([^：:\n]{1,8})[：:]\s*(.+)$/s.exec(line);
    const named = prefix && (group || prefix[1] === contact.name) ? prefix : null;
    const from = named ? named[1] : lastSender || contact.name;
    const body = named ? named[2] : line;
    remaining += index === 0 && phrase?.delay !== undefined ? Math.max(0, phrase.delay) : replyDuration(body);
    return {
      id: `chat-reply-${id}-${index}`, remaining,
      effect: { ifOnline: true, actor: 'system', sound,
        message: { thread, from, text: body, id: `chat-reply-message-${id}-${index}` } },
    };
  });
  // appendMessage in the story engine is the sole journal writer for sends.
  return mergeEffects({
    draft: { thread, text: '' },
    message: { thread, from: '陈默', text, id: `chat-${id}` },
    ...(schedule.length ? { schedule } : {}),
  }, phrase?.effect);
}

const clock = (seconds: boolean) => new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(seconds ? { second: '2-digit' } : {}),
});
const exact = clock(true), short = clock(false);
const date = new Intl.DateTimeFormat('zh-CN', {timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'});
export function timeLabel(at: string, seconds = false) {
  const value = Date.parse(at);
  return Number.isFinite(value) ? (seconds ? exact : short).format(value) : at;
}
export function dayLabel(at: string) {
  const value = Date.parse(at);
  return Number.isFinite(value) ? date.format(value).replaceAll('/', '-') : '';
}
