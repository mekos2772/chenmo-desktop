import { create } from 'zustand';
import { changeCamera, emptyCamera, type CameraAction, type CameraBeat } from './ooVideo';
import { CH1_OFFLINE_MESSAGE, CH1_OFFLINE_MESSAGE_TIME, LOCAL_ACCOUNT, getOoConversation, isOoContactOnline, ooAuthorName } from './computerTypes';
import type { ComputerEvent, ComputerRuntime, ComputerSnapshot, NetworkCredentials, OoAttachment, OoConversationId, OoMessage, OoPresence, OoScheduledStoryLine, OoSnapshot, OoStoryCue, OoStoryDefinition, OoStoryLine, OoStoryQuickReply, OoStoryState } from './computerTypes';

function emptyConversations() { return { akai: { draft: '', unread: 0 }, 'class-3': { draft: '', unread: 0 } }; }
function emptyContacts() { return { akai: false, teacher: false, xiaoyu: false, wanghao: false }; }
function normalizedReply(text: string) { return text.toLowerCase().replace(/[\s，。！？、,.!?…“”‘’"'：:；;]/gu, ''); }
function normalizedOo(oo: OoSnapshot): OoSnapshot {
  const conversations = oo.conversations ?? { akai: { draft: oo.draft, unread: oo.unread }, 'class-3': { draft: '', unread: 0 } };
  return { ...oo, conversations, draft: conversations.akai.draft, unread: conversations.akai.unread + conversations['class-3'].unread, contacts: oo.contacts ?? emptyContacts() };
}
/** Reconstruct each response from the history available when its trigger arrived.
 * A later transfer cannot change an earlier branch, even on the same clock tick. */
function storyBatches(definition: OoStoryDefinition, messages: readonly OoMessage[]) {
  const batches = new Map<string, readonly OoStoryLine[]>();
  for (const cue of definition.cues) batches.set(`${definition.id}:${cue.id}`, cue.lines);
  for (const reply of definition.quickReplies) batches.set(`${definition.id}:reply:${reply.id}`, reply.response ?? []);
  for (const [beat, lines] of Object.entries(definition.camera ?? {})) batches.set(`${definition.id}:video:${beat}`, lines);
  const events = new Set<string>();
  const answered = new Set<OoAttachment['kind']>();
  for (const message of messages) {
    if (message.delivery === 'received') {
      const split = message.id.lastIndexOf(':');
      const line = batches.get(message.id.slice(0, split))?.find(line => line.id === message.id.slice(split + 1));
      if (line?.storyEvent) events.add(line.storyEvent);
    }
    if (message.delivery !== 'sent' || !message.attachment) continue;
    const kind = message.attachment.kind;
    if (answered.has(kind)) continue;
    const branch = definition.attachmentRepliesWhen?.find(branch => branch.kind === kind && answered.has(branch.requiresAttachment));
    const lines = (branch?.lines ?? definition.attachmentReplies[kind]).filter(line => !line.requiresEvent || events.has(line.requiresEvent));
    if (!lines.length) continue;
    batches.set(`${definition.id}:attachment:${message.id}`, lines);
    answered.add(kind);
  }
  return { batches, events };
}
export function initialComputerSnapshot(): ComputerSnapshot {
  return {
    version: 1, phase: 'off', startupPending: false,
    network: { phase: 'disconnected', credentials: { username: LOCAL_ACCOUNT.broadbandUser, passwordSaved: true, saveCredentials: true, scope: 'all-users' }, connectedAt: null, error: null },
    oo: { phase: 'stopped', account: LOCAL_ACCOUNT.ooNumber, rememberPassword: false, passwordSaved: false, autoLogin: false, presence: 'online', loginStep: 0, error: null, unread: 0, offlineMessageDelivered: false, soundEnabled: true, draft: '', messages: [], conversations: emptyConversations(), contacts: emptyContacts() },
    display: { background: 'bliss', showDesktopIcons: true, clockOffsetMs: 0 },
  };
}

type OoSettings = Partial<Pick<OoSnapshot, 'account' | 'rememberPassword' | 'autoLogin' | 'presence' | 'soundEnabled'>>;
interface ComputerState extends ComputerSnapshot {
  bind: (runtime: ComputerRuntime) => () => void;
  reset: () => void;
  hydrate: (snapshot?: ComputerSnapshot, legacyConnected?: boolean) => void;
  snapshot: () => ComputerSnapshot;
  boot: (restart?: boolean) => void;
  loginUser: () => void;
  logoff: () => void;
  standby: () => void;
  wake: () => void;
  powerOff: () => void;
  setNetworkCredentials: (patch: Partial<NetworkCredentials>) => void;
  connect: (password: string | null) => void;
  cancelConnect: () => void;
  disconnect: () => void;
  launchOo: () => void;
  setOoSettings: (patch: OoSettings) => void;
  loginOo: (password: string | null) => void;
  cancelOoLogin: () => void;
  signOutOo: () => void;
  exitOo: () => void;
  setPresence: (presence: OoPresence) => void;
  setDraft: (draft: string, conversationId?: OoConversationId) => void;
  sendMessage: (conversationId?: OoConversationId) => void;
  readMessages: (conversationId?: OoConversationId) => void;
  sendAttachment: (attachment: OoAttachment) => string | null;
  cancelAttachment: (messageId: string) => void;
  sendQuickReply: (replyId: string, conversationId: OoConversationId) => void;
  noteStoryEvent: (id: string) => void;
  cameraAction: (action: CameraAction, shot?: number) => void;
  saveCameraStill: (fileId: string) => void;
  cameraProgress: (shot: number, elapsed: number) => void;
  cameraEcho: (shot: number, gaps: number[]) => void;
  setDisplay: (patch: Partial<ComputerSnapshot['display']>) => void;
}

/** One clock owns boot, PPPoE, messenger and injected chapter conversations. */
export function createComputerStore() {
  let runtime: ComputerRuntime | null = null;
  let storyAnchor: number | null = null;
  // The player advances this cursor only while the corresponding feed is actually visible.
  let cameraCursor: { shot: number; elapsedMs: number } | undefined;
  const jobs = new Map<string, Array<() => void>>();
  function cancel(group: string) { for (const stop of jobs.get(group) ?? []) stop(); jobs.delete(group); }
  function cancelAll() { for (const group of [...jobs.keys()]) cancel(group); }
  function emit(type: string, payload: ComputerEvent['payload'] = {}, actor: ComputerEvent['actor'] = 'system') { runtime?.onEvent({ type, actor, payload }); }
  function schedule(group: string, delay: number, action: () => void) {
    if (!runtime) return;
    const list = jobs.get(group) ?? [];
    let stop: () => void = () => {};
    stop = runtime.clock.schedule(delay, () => {
      const active = jobs.get(group);
      if (active) { const index = active.indexOf(stop); if (index >= 0) active.splice(index, 1); if (!active.length) jobs.delete(group); }
      action();
    });
    list.push(stop); jobs.set(group, list);
  }
  return create<ComputerState>((set, get) => {
    function isStoryActive() {
      const state = get();
      return !!runtime?.story && state.phase === 'desktop' && state.network.phase === 'connected' && state.oo.phase === 'online';
    }
    function settleStoryTime() {
      if (storyAnchor === null || !runtime) return;
      const now = runtime.clock.getStoryTimeMs();
      const delta = Math.max(0, now - storyAnchor); storyAnchor = now;
      if (delta && get().oo.story) set(state => ({ oo: { ...state.oo, story: { ...state.oo.story!, elapsedMs: state.oo.story!.elapsedMs + delta } } }));
    }
    function pauseStory() { settleStoryTime(); storyAnchor = null; cancel('oo-story'); set(state => ({ oo: { ...state.oo, typing: {} } })); }
    function initialStory(definition: OoStoryDefinition): OoStoryState {
      return { version: 1, definitionId: definition.id, scriptRevision: definition.revision ?? 1, started: false, observedEvents: [], elapsedMs: 0, firedCueIds: [], completedCues: {}, pending: [], attachmentSentAt: {}, usedReplyIds: [], usedReplyGroups: [], availableReplies: [], lastConversationActivityAtMs: {} };
    }
    function withCueTails(pending: readonly OoScheduledStoryLine[]) {
      const lastPendingByCue = new Map<string, string>();
      for (const item of [...pending].sort((a, b) => a.dueAtMs - b.dueAtMs)) if (item.cueId) lastPendingByCue.set(item.cueId, item.id);
      return pending.map(item => item.cueId ? { ...item, lastInCue: lastPendingByCue.get(item.cueId) === item.id } : item);
    }
    function ensureStory() {
      const definition = runtime?.story; if (!definition) return;
      if (get().oo.story?.definitionId !== definition.id) set(state => ({ oo: { ...normalizedOo(state.oo), story: initialStory(definition) } }));
      let story = get().oo.story!;
      if (story.scriptRevision !== (definition.revision ?? 1)) {
        const { batches, events } = storyBatches(definition, get().oo.messages);
        for (const event of story.observedEvents ?? []) events.add(event);
        const received = new Set(get().oo.messages.filter(message => message.delivery === 'received').map(message => message.id));
        const affected = new Set<string>();
        const pending = story.pending.flatMap(item => {
          const lines = batches.get(item.batchId);
          const line = lines?.find(candidate => candidate.id === item.line.id);
          if (!line || received.has(item.id)) { if (item.cueId) affected.add(item.cueId); return []; }
          return [{ ...item, line: { ...line } }];
        });
        const migratedPending = withCueTails(pending);
        const completedCues = { ...story.completedCues };
        for (const id of affected) if (!pending.some(item => item.cueId === id) && completedCues[id] === undefined) completedCues[id] = story.elapsedMs;
        story = { ...story, observedEvents: [...events], pending: migratedPending, completedCues, scriptRevision: definition.revision ?? 1 };
        set(state => ({ oo: { ...state.oo, story } }));
      }
      const normalizedPending = withCueTails(story.pending);
      if (normalizedPending.some((item, index) => item.lastInCue !== story.pending[index]?.lastInCue)) {
        story = { ...story, pending: normalizedPending };
        set(state => ({ oo: { ...state.oo, story } }));
      }
      if (get().oo.phase === 'online' && !story.started) set(state => ({ oo: { ...state.oo, story: { ...story, started: true }, contacts: story.firedCueIds.length ? state.oo.contacts : { ...definition.initialContacts } } }));
    }
    function replyExpired(reply: OoStoryQuickReply, story: OoStoryState) {
      if (reply.unlessEvent && story.observedEvents?.includes(reply.unlessEvent)) return true;
      if (reply.onlyDuringCall && get().oo.camera?.mode !== 'call') return true;
      if (reply.beforeAttachment && story.attachmentSentAt[reply.beforeAttachment] !== undefined) return true;
      if (!reply.beforeCueId) return false;
      const cutoff = runtime?.story?.cues.find(cue => cue.id === reply.beforeCueId);
      return story.firedCueIds.includes(reply.beforeCueId) || !!(cutoff?.beforeCueId && story.firedCueIds.includes(cutoff.beforeCueId));
    }
    function updateReplies() {
      const definition = runtime?.story, oo = get().oo, story = oo.story;
      if (!definition || !story) return;
      const pendingGroups = new Set(oo.messages.filter(message => message.delivery === 'pending' && message.quickReplyId).map(message => definition.quickReplies.find(reply => reply.id === message.quickReplyId)?.group));
      const availableReplies = definition.quickReplies.filter(reply => (!reply.afterCueId || story.completedCues[reply.afterCueId] !== undefined)
        && !replyExpired(reply, story)
        && !(reply.outsideCall && oo.camera?.mode === 'call')
        && !story.usedReplyIds.includes(reply.id) && !story.usedReplyGroups.includes(reply.group) && !pendingGroups.has(reply.group)
        && (!reply.requiresEvent || story.observedEvents?.includes(reply.requiresEvent))
        && (!reply.requiresEvents || reply.requiresEvents.every(event=>story.observedEvents?.includes(event)))
        && (!reply.requiresAttachment || story.attachmentSentAt[reply.requiresAttachment] !== undefined)
        && (!reply.beforeAttachment || !oo.messages.some(message => message.attachment?.kind === reply.beforeAttachment && (message.delivery === 'pending' || message.delivery === 'sent')))
        && oo.contacts?.[reply.contact] === true).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
      set(state => ({ oo: { ...state.oo, story: { ...state.oo.story!, availableReplies } } }));
    }
    function cueDueAt(cue: OoStoryCue, story: OoStoryState): number {
      const oo = get().oo;
      if (oo.camera?.mode === 'call' && cue.conversationId === 'akai') return Infinity;
      if ((oo.camera?.mode === 'local' || oo.camera?.frozen) && cue.lines.some(line => line.video === 'request')) return Infinity;
      if (cue.beforeCueId && story.firedCueIds.includes(cue.beforeCueId)) return Infinity;
      if (cue.waitForRead && getOoConversation(oo, cue.conversationId).unread > 0) return Infinity;
      if (oo.messages.some(message => message.delivery === 'pending' && (message.conversationId ?? 'akai') === cue.conversationId)) return Infinity;
      const triggeredAt = Math.min(...cue.triggers.map(trigger => {
        if (trigger.type === 'elapsed') return trigger.atMs;
        if (trigger.type === 'after-cue') return story.completedCues[trigger.cueId] === undefined ? Infinity : story.completedCues[trigger.cueId] + trigger.delayMs;
        const sentAt = story.attachmentSentAt[trigger.kind];
        return sentAt === undefined ? Infinity : sentAt + trigger.delayMs;
      }));
      return Math.max(triggeredAt, (story.lastConversationActivityAtMs?.[cue.conversationId] ?? 0) + (cue.quietMs ?? 0));
    }
    function queueLines(prefix: string, conversationId: OoConversationId, lines: readonly OoStoryLine[], delayMs: number, cueId?: string) {
      const story = get().oo.story; if (!story || !lines.length) return;
      const preceding = story.pending.filter(item => item.conversationId === conversationId);
      let dueAt = Math.max(story.elapsedMs + delayMs, ...preceding.map(item => item.dueAtMs + 1300));
      const pending: OoScheduledStoryLine[] = lines.map((line, index) => {
        dueAt += line.delayMs ?? (index ? 3000 : 0);
        return { id: `${prefix}:${line.id}`, batchId: prefix, conversationId, cueId, dueAtMs: dueAt, lastInCue: index === lines.length - 1, line: { ...line } };
      });
      set(state => ({ oo: { ...state.oo, story: { ...state.oo.story!, pending: [...state.oo.story!.pending, ...pending] } } }));
    }
    function retireSatisfiedCues() {
      const story = get().oo.story, definition = runtime?.story;
      if (!story || !definition) return;
      const completed = definition.cues.filter(cue => cue.skipAfterAttachment && get().oo.messages.some(message => message.delivery === 'sent' && message.attachment?.kind === cue.skipAfterAttachment)).map(cue => cue.id);
      if (!completed.some(id => !story.firedCueIds.includes(id) || story.pending.some(line => line.cueId === id))) return;
      set(state => ({ oo: { ...state.oo, story: { ...story, firedCueIds: [...new Set([...story.firedCueIds, ...completed])], completedCues: { ...story.completedCues, ...Object.fromEntries(completed.filter(id => story.completedCues[id] === undefined).map(id => [id, story.elapsedMs])) }, pending: story.pending.filter(line => !line.cueId || !completed.includes(line.cueId)) } } }));
    }
    function retireObsoleteLines() {
      const oo = get().oo, story = oo.story;
      if (!story) return;
      const definition = runtime?.story;
      if (!definition) return;
      const obsolete = story.pending.filter(item => {
        const line = item.line;
        if (!oo.contacts?.[line.author]
          || (line.unlessAttachment && story.attachmentSentAt[line.unlessAttachment] !== undefined)
          || (line.requiresAttachment && story.attachmentSentAt[line.requiresAttachment] === undefined)
          || (line.onlyDuringCall && oo.camera?.mode !== 'call')
          || (line.onlySmallVideo && (oo.camera?.mode !== 'call' || oo.camera.enlarged || oo.camera.frozen))
          || (line.unlessEvent && story.observedEvents?.includes(line.unlessEvent))
          || (line.video === 'request' && (oo.camera?.request || oo.camera?.frozen))
          || (line.requiresEvent && !story.observedEvents?.includes(line.requiresEvent))
          || (line.unlessReplyGroup && story.usedReplyGroups.includes(line.unlessReplyGroup))) return true;
        if (item.cueId) {
          const cutoff = definition.cues.find(cue => cue.id === item.cueId)?.beforeCueId;
          return cutoff && story.firedCueIds.includes(cutoff);
        }
        if (item.batchId.startsWith(`${definition.id}:attachment:`)) {
          return definition.attachmentRepliesBeforeCueId && story.firedCueIds.includes(definition.attachmentRepliesBeforeCueId);
        }
        const reply = definition.quickReplies.find(reply => item.batchId === `${definition.id}:reply:${reply.id}`);
        return reply && replyExpired(reply, story);
      });
      if (!obsolete.length) return;
      const removed = new Set(obsolete.map(item => item.id));
      const remaining = story.pending.filter(item => !removed.has(item.id));
      const pending = withCueTails(remaining);
      const completedCues = { ...story.completedCues };
      for (const item of obsolete) if (item.cueId && !pending.some(line => line.cueId === item.cueId)) completedCues[item.cueId] ??= story.elapsedMs;
      set(state => ({ oo: { ...state.oo, story: { ...story, pending, completedCues } } }));
      updateReplies();
    }
    function fireCue(cue: OoStoryCue) {
      const story = get().oo.story; if (!story || story.firedCueIds.includes(cue.id)) return;
      set(state => ({ oo: { ...state.oo, story: { ...state.oo.story!, firedCueIds: [...state.oo.story!.firedCueIds, cue.id] } } }));
      queueLines(`${story.definitionId}:${cue.id}`, cue.conversationId, cue.lines, 0, cue.id);
      updateReplies();
    }
    function notify(message: OoMessage) {
      emit('oo.message_received', { messageId: message.id, conversationId: message.conversationId ?? 'akai', author: ooAuthorName(message.sender), text: message.text, unread: get().oo.unread });
    }
    function commitStoryLine(item: OoScheduledStoryLine) {
      const oo = get().oo, story = oo.story; if (!story) return;
      const conversations = { ...normalizedOo(oo).conversations! };
      const message: OoMessage = { id: item.id, conversationId: item.conversationId, sender: item.line.author, text: item.line.text, timeMs: runtime?.clock.getStoryTimeMs() ?? 0, delivery: 'received', ...(item.line.video ? { video: item.line.video } : {}) };
      const exists = oo.messages.some(existing => existing.id === item.id);
      if (!exists) conversations[item.conversationId] = { ...conversations[item.conversationId], unread: conversations[item.conversationId].unread + 1 };
      const completedCues = item.lastInCue && item.cueId ? { ...story.completedCues, [item.cueId]: story.elapsedMs } : story.completedCues;
      const following = story.pending.filter(line => line.id !== item.id && line.batchId === item.batchId);
      const earliest = Math.min(...following.map(line => line.dueAtMs));
      const nextDelay = following.find(line => line.dueAtMs === earliest)?.line.delayMs ?? 3000;
      const shiftMs = Number.isFinite(earliest) ? Math.max(0, story.elapsedMs + nextDelay - earliest) : 0;
      const pending = story.pending.filter(line => line.id !== item.id).map(line => line.conversationId === item.conversationId && Number.isFinite(earliest) && line.dueAtMs >= earliest ? { ...line, dueAtMs: line.dueAtMs + shiftMs } : line);
      set({ oo: normalizedOo({ ...oo, conversations, messages: exists ? oo.messages : [...oo.messages, message], contacts: item.line.offlineAfter ? { ...(oo.contacts ?? emptyContacts()), [item.line.offlineAfter]: false } : oo.contacts, story: { ...story, completedCues, pending, observedEvents: item.line.storyEvent ? [...new Set([...(story.observedEvents ?? []), item.line.storyEvent])] : story.observedEvents, lastDeliveryAtMs: story.elapsedMs, lastConversationActivityAtMs: { ...story.lastConversationActivityAtMs, [item.conversationId]: story.elapsedMs } } }) });
      if (!exists && message.video) {
        const camera = get().oo.camera ?? emptyCamera;
        const next = message.video === 'request' ? { ...camera, request: 'waiting' as const } : { ...camera, still: 'offered' as const };
        set(state => ({ oo: { ...state.oo, camera: next } }));
        emit('oo.video.' + message.video, { messageId: message.id });
      }
      if (item.line.offlineAfter === 'akai' && get().oo.camera?.mode !== 'local') get().cameraAction('interrupt');
      updateReplies();
      if (!exists) notify(message);
      if (item.line.offlineAfter) emit('oo.contact_offline', { contact: item.line.offlineAfter });
    }
    function pendingDue(item: OoScheduledStoryLine, story: OoStoryState) {
      return Math.max(item.dueAtMs, (story.lastDeliveryAtMs ?? -Infinity) + 1000);
    }
    function armStory() {
      cancel('oo-story');
      if (!isStoryActive()) { storyAnchor = null; return; }
      ensureStory();
      if (storyAnchor === null) storyAnchor = runtime!.clock.getStoryTimeMs();
      settleStoryTime();
      retireSatisfiedCues();
      retireObsoleteLines();
      const story = get().oo.story!, definition = runtime!.story!;
      const next = [...story.pending].sort((a, b) => pendingDue(a, story) - pendingDue(b, story))[0];
      const nextDue = next ? pendingDue(next, story) : Math.min(...definition.cues.filter(cue => !story.firedCueIds.includes(cue.id)).map(cue => cueDueAt(cue, story)));
      const typing = next && nextDue - story.elapsedMs <= 1500 && (!runtime?.canDeliver || runtime.canDeliver()) ? { [next.conversationId]: next.line.author } : {};
      if (JSON.stringify(get().oo.typing ?? {}) !== JSON.stringify(typing)) set(state => ({ oo: { ...state.oo, typing } }));
      const wakeAt = next && nextDue - story.elapsedMs > 1500 ? nextDue - 1500 : next && !Object.keys(typing).length && nextDue > story.elapsedMs ? Math.min(nextDue, story.elapsedMs + 250) : nextDue;
      if (Number.isFinite(wakeAt)) schedule('oo-story', Math.max(0, wakeAt - story.elapsedMs), pumpStory);
    }
    function pumpStory() {
      if (!isStoryActive()) { pauseStory(); return; }
      settleStoryTime();
      if (runtime?.canDeliver && !runtime.canDeliver()) { if (Object.keys(get().oo.typing ?? {}).length) set(state => ({ oo: { ...state.oo, typing: {} } })); schedule('oo-story', 250, pumpStory); return; }
      retireObsoleteLines();
      let story = get().oo.story!;
      if (!story.pending.length) {
        const cue = runtime!.story!.cues.filter(candidate => !story.firedCueIds.includes(candidate.id) && cueDueAt(candidate, story) <= story.elapsedMs).sort((a, b) => cueDueAt(a, story) - cueDueAt(b, story))[0];
        if (cue) { fireCue(cue); retireObsoleteLines(); }
        story = get().oo.story!;
      }
      const next = [...story.pending].sort((a, b) => pendingDue(a, story) - pendingDue(b, story))[0];
      if (next && pendingDue(next, story) <= story.elapsedMs) commitStoryLine(next);
      armStory();
    }
    function resumeMessenger() {
      if (runtime?.story) { ensureStory(); updateReplies(); armStory(); }
      else if (get().oo.phase === 'online' && !get().oo.offlineMessageDelivered) schedule('delivery', 850, deliverOfflineMessage);
    }
    function failPending(oo: OoSnapshot): OoSnapshot {
      return { ...oo, messages: oo.messages.map(message => message.delivery === 'pending' ? { ...message, delivery: 'failed' } : message) };
    }
    function stopConnection(reason: string) {
      get().cameraAction('interrupt');
      pauseStory(); cancel('network'); cancel('oo-login'); cancel('delivery');
      for (const group of [...jobs.keys()]) if (group.startsWith('transfer:')) cancel(group);
      const current = get();
      const active = current.oo.phase === 'online' || current.oo.phase === 'signing-in';
      set({ network: { ...current.network, phase: 'disconnected', connectedAt: null, error: null }, oo: { ...failPending(current.oo), phase: active ? 'disconnected' : current.oo.phase, loginStep: 0, error: active ? '网络连接已断开，请检查网络后重新登录。' : current.oo.error } });
      updateReplies();
      if (current.network.phase === 'connected') emit('network.disconnected', { reason });
      if (active) emit('oo.connection_lost', { reason });
    }
    function deliverOfflineMessage() {
      const current = get();
      if (runtime?.story || current.oo.phase !== 'online' || current.network.phase !== 'connected' || current.oo.offlineMessageDelivered) return;
      const message: OoMessage = { id: 'akai-offline-2229', sender: 'akai', conversationId: 'akai', text: CH1_OFFLINE_MESSAGE, timeMs: CH1_OFFLINE_MESSAGE_TIME, delivery: 'received' };
      const conversations = { ...normalizedOo(current.oo).conversations! };
      conversations.akai = { ...conversations.akai, unread: conversations.akai.unread + 1 };
      set({ oo: normalizedOo({ ...current.oo, conversations, offlineMessageDelivered: true, messages: [...current.oo.messages, message] }) });
      notify(message);
    }
    function completeUserLogin() {
      const startup = get().startupPending === true;
      set({ phase: 'desktop', startupPending: false }); emit('computer.desktop_ready', { startup });
      if (get().oo.autoLogin && get().oo.passwordSaved) get().launchOo();
      armStory();
    }
    function resumePending() {
      const current = get();
      if (current.phase === 'bios' || current.phase === 'restarting') {
        const restart = current.phase === 'restarting';
        schedule('boot', restart ? 1000 : 650, () => { set({ phase: 'boot' }); emit('computer.booting'); });
        schedule('boot', restart ? 3800 : 3300, () => { set({ phase: 'users' }); emit('computer.welcome'); });
      } else if (current.phase === 'boot') schedule('boot', 2600, () => { set({ phase: 'users' }); emit('computer.welcome'); });
      else if (current.phase === 'welcome') schedule('boot', 1400, completeUserLogin);
      else if (current.phase === 'logging-off') schedule('boot', 1700, () => { set({ phase: 'users' }); emit('computer.logged_off'); });
      if (current.oo.phase === 'online') resumeMessenger();
    }
    function canSend(conversationId: OoConversationId) {
      const state = get();
      if (state.oo.phase === 'online' && state.network.phase === 'connected' && state.phase === 'desktop') return true;
      set({ oo: { ...state.oo, error: '您当前处于离线状态，请登录后再发送消息。' } });
      emit('oo.send_failed', { reason: 'offline', conversationId }, 'player'); return false;
    }
    function noteConversationActivity(conversationId: OoConversationId) {
      settleStoryTime();
      const story = get().oo.story;
      if (story) set(state => ({ oo: { ...state.oo, story: { ...story, lastConversationActivityAtMs: { ...story.lastConversationActivityAtMs, [conversationId]: story.elapsedMs } } } }));
    }
    function addReplyResponse(reply: OoStoryQuickReply) {
      settleStoryTime();
      const story = get().oo.story; if (!story || story.usedReplyGroups.includes(reply.group) || replyExpired(reply, story)) return;
      set(state => ({ oo: { ...state.oo, story: { ...state.oo.story!, usedReplyIds: [...state.oo.story!.usedReplyIds, reply.id], usedReplyGroups: [...state.oo.story!.usedReplyGroups, reply.group] } } }));
      if (reply.storyEvent) get().noteStoryEvent(reply.storyEvent);
      retireObsoleteLines();
      if (reply.response) queueLines(`${story.definitionId}:reply:${reply.id}`, reply.conversationId, reply.response, 1300);
      if (reply.triggerCueId) {
        const cue = runtime?.story?.cues.find(candidate => candidate.id === reply.triggerCueId);
        if (cue && !get().oo.story!.firedCueIds.includes(cue.id)) {
          set(state => ({ oo: { ...state.oo, story: { ...state.oo.story!, firedCueIds: [...state.oo.story!.firedCueIds, cue.id] } } }));
          queueLines(`${story.definitionId}:${cue.id}`, cue.conversationId, cue.lines, 1500, cue.id);
        }
      }
      updateReplies(); armStory();
    }
    function sendText(text: string, conversationId: OoConversationId, reply?: OoStoryQuickReply, clearDraft = false) {
      if (!text || text.length > 4500 || !canSend(conversationId)) return;
      const id = 'self-' + crypto.randomUUID();
      const conversations = { ...normalizedOo(get().oo).conversations! };
      if (clearDraft) conversations[conversationId] = { ...conversations[conversationId], draft: '' };
      set(state => ({ oo: normalizedOo({ ...state.oo, conversations, error: null, messages: [...state.oo.messages, { id, conversationId, sender: 'self', text, timeMs: runtime?.clock.getStoryTimeMs() ?? 0, delivery: 'pending', ...(reply ? { quickReplyId: reply.id } : {}) }] }) }));
      noteConversationActivity(conversationId); updateReplies(); armStory();
      schedule('delivery', 400, () => {
        const message = get().oo.messages.find(message => message.id === id);
        if (!message || message.delivery !== 'pending') return;
        const connected = get().network.phase === 'connected' && get().oo.phase === 'online';
        set(state => ({ oo: { ...state.oo, messages: state.oo.messages.map(message => message.id === id ? { ...message, delivery: connected ? 'sent' : 'failed' } : message) } }));
        emit(connected ? 'oo.message_sent' : 'oo.send_failed', { messageId: id, conversationId, quickReplyId: reply?.id ?? null, offlineRecipient: conversationId === 'akai' && !isOoContactOnline(get().oo, 'akai') }, 'player');
        noteConversationActivity(conversationId);
        if (connected && reply && isOoContactOnline(get().oo, reply.contact)) addReplyResponse(reply);
        updateReplies(); armStory();
      });
    }
    return {
      ...initialComputerSnapshot(),
      bind: next => {
        pauseStory(); cancelAll(); set(state => ({ oo: failPending(state.oo) })); runtime = next; resumePending();
        return () => { if (runtime === next) { pauseStory(); cancelAll(); set(state => ({ oo: failPending(state.oo) })); runtime = null; } };
      },
      reset: () => { cameraCursor = undefined; pauseStory(); cancelAll(); set(initialComputerSnapshot()); },
      hydrate: (snapshot, legacyConnected = false) => {
        cameraCursor = undefined;
        pauseStory(); cancelAll(); const base = initialComputerSnapshot();
        if (!snapshot || snapshot.version !== 1) {
          set({ ...base, phase: 'desktop', network: { ...base.network, phase: legacyConnected ? 'connected' : 'disconnected', connectedAt: legacyConnected ? runtime?.clock.getStoryTimeMs() ?? null : null } }); return;
        }
        const ooPhase = snapshot.oo.phase === 'signing-in' ? 'signed-out' : snapshot.oo.phase;
        const connected = snapshot.network.phase === 'connected';
        const startupPending = snapshot.startupPending ?? ['bios', 'boot', 'restarting', 'users', 'welcome'].includes(snapshot.phase);
        set({ ...snapshot, startupPending, network: { ...snapshot.network, phase: connected ? 'connected' : 'disconnected', error: null }, oo: normalizedOo({ ...base.oo, ...failPending(snapshot.oo), conversations: snapshot.oo.conversations, typing: {}, phase: !connected && ooPhase === 'online' ? 'disconnected' : ooPhase, loginStep: 0, error: null }), display: { ...base.display, ...snapshot.display } });
        resumePending();
      },
      snapshot: () => {
        settleStoryTime();
        const { version, phase, startupPending, network, oo, display } = get();
        const saved = normalizedOo(oo);
        if (saved.camera && cameraCursor?.shot === saved.camera.shot) saved.camera = { ...saved.camera, elapsedMs: cameraCursor.elapsedMs };
        return structuredClone({ version, phase, startupPending, network, oo: saved, display });
      },
      boot: (restart = false) => {
        pauseStory(); cancelAll(); stopConnection('restart');
        const current = get(), conversations = emptyConversations();
        for (const id of ['akai', 'class-3'] as const) conversations[id].unread = getOoConversation(current.oo, id).unread;
        set({ phase: restart ? 'restarting' : 'bios', startupPending: true, oo: normalizedOo({ ...current.oo, conversations, phase: 'stopped', draft: '', error: null, loginStep: 0, passwordSaved: current.oo.rememberPassword && current.oo.passwordSaved }) });
        emit(restart ? 'computer.restarting' : 'computer.powered_on', {}, 'player');
        resumePending();
      },
      loginUser: () => {
        if (get().phase !== 'users') return;
        set({ phase: 'welcome' }); emit('computer.user_logging_in', { user: 'chenmo' }, 'player'); schedule('boot', 1400, completeUserLogin);
      },
      logoff: () => {
        if (get().phase !== 'desktop') return;
        pauseStory(); cancelAll(); stopConnection('logoff');
        const conversations = emptyConversations();
        for (const id of ['akai', 'class-3'] as const) conversations[id].unread = getOoConversation(get().oo, id).unread;
        set({ phase: 'logging-off', startupPending: false, oo: normalizedOo({ ...get().oo, conversations, phase: 'stopped', draft: '', error: null, loginStep: 0 }) }); emit('computer.logging_off', {}, 'player');
        resumePending();
      },
      standby: () => { if (get().phase === 'desktop') { stopConnection('standby'); set({ phase: 'standby' }); emit('computer.standby', {}, 'player'); } },
      wake: () => { if (get().phase === 'standby') { set({ phase: 'desktop' }); emit('computer.resumed', {}, 'player'); armStory(); } },
      powerOff: () => { pauseStory(); cancelAll(); stopConnection('power-off'); set({ phase: 'off', startupPending: false, oo: { ...get().oo, phase: 'stopped', loginStep: 0 } }); },
      setNetworkCredentials: patch => set(state => ({ network: { ...state.network, credentials: { ...state.network.credentials, ...patch, ...(patch.saveCredentials === false ? { passwordSaved: false } : {}) } } })),
      connect: password => {
        if (get().network.phase === 'connected' || ['dialing', 'authenticating', 'registering'].includes(get().network.phase)) return;
        cancel('network'); const credentials = get().network.credentials;
        const valid = credentials.username.trim() === LOCAL_ACCOUNT.broadbandUser && (password === LOCAL_ACCOUNT.broadbandPassword || (password === null && credentials.passwordSaved));
        set({ network: { ...get().network, phase: 'dialing', error: null } }); emit('network.connect_requested', {}, 'player');
        schedule('network', 650, () => set(state => ({ network: { ...state.network, phase: 'authenticating' } })));
        schedule('network', 1400, () => {
          if (!valid) { set(state => ({ network: { ...state.network, phase: 'error', error: '错误 691：由于域上的用户名和/或密码无效而拒绝访问。' } })); emit('network.authentication_failed', { code: 691 }); return; }
          set(state => ({ network: { ...state.network, phase: 'registering' } }));
          schedule('network', 700, () => {
            set(state => ({ network: { ...state.network, phase: 'connected', connectedAt: runtime?.clock.getStoryTimeMs() ?? null, credentials: { ...state.network.credentials, passwordSaved: state.network.credentials.saveCredentials } } }));
            emit('network.connected', { connection: 'broadband', speedMbps: 100 });
            if (get().oo.autoLogin && get().oo.passwordSaved && get().oo.phase !== 'online') get().loginOo(null);
          });
        });
      },
      cancelConnect: () => { if (get().network.phase !== 'connected') { cancel('network'); set(state => ({ network: { ...state.network, phase: 'disconnected', error: null } })); emit('network.connect_cancelled', {}, 'player'); } },
      disconnect: () => stopConnection('player'),
      launchOo: () => {
        if (get().oo.phase === 'stopped') set(state => ({ oo: { ...state.oo, phase: 'signed-out', error: null } }));
        emit('oo.launched', {}, 'player');
        if (get().oo.autoLogin && get().oo.passwordSaved && get().network.phase === 'connected' && get().oo.phase !== 'online') get().loginOo(null);
      },
      setOoSettings: patch => set(state => ({ oo: { ...state.oo, ...patch, ...(patch.rememberPassword === false ? { passwordSaved: false, autoLogin: false } : patch.autoLogin === true ? { rememberPassword: true } : {}) } })),
      loginOo: password => {
        if (get().oo.phase === 'online' || get().oo.phase === 'signing-in') return;
        cancel('oo-login'); const current = get();
        const valid = current.oo.account.trim() === LOCAL_ACCOUNT.ooNumber && (password === LOCAL_ACCOUNT.ooPassword || (password === null && current.oo.passwordSaved));
        set({ oo: { ...current.oo, phase: 'signing-in', loginStep: 0, error: null } }); emit('oo.login_requested', { presence: current.oo.presence }, 'player');
        schedule('oo-login', 500, () => set(state => ({ oo: { ...state.oo, loginStep: 1 } })));
        schedule('oo-login', 1350, () => {
          if (get().network.phase !== 'connected') { set(state => ({ oo: { ...state.oo, phase: 'signed-out', loginStep: 0, error: '登录超时，请检查您的网络设置后重试。' } })); emit('oo.login_failed', { reason: 'network' }); return; }
          if (!valid) { set(state => ({ oo: { ...state.oo, phase: 'signed-out', loginStep: 0, error: '您输入的帐号或密码不正确，请重新输入。' } })); emit('oo.login_failed', { reason: 'credentials' }); return; }
          set(state => ({ oo: { ...state.oo, loginStep: 2 } }));
          schedule('oo-login', 750, () => {
            if (get().network.phase !== 'connected') return;
            set(state => ({ oo: { ...state.oo, phase: 'online', loginStep: 0, error: null, passwordSaved: state.oo.rememberPassword } })); emit('oo.logged_in'); resumeMessenger();
          });
        });
      },
      cancelOoLogin: () => { cancel('oo-login'); set(state => ({ oo: { ...state.oo, phase: 'signed-out', loginStep: 0, error: null } })); emit('oo.login_cancelled', {}, 'player'); },
      signOutOo: () => {
        get().cameraAction('interrupt');
        pauseStory(); cancel('oo-login'); cancel('delivery'); for (const group of [...jobs.keys()]) if (group.startsWith('transfer:')) cancel(group);
        set(state => ({ oo: { ...failPending(state.oo), phase: 'signed-out', loginStep: 0, error: null, passwordSaved: state.oo.rememberPassword && state.oo.passwordSaved } })); updateReplies(); emit('oo.logged_out', {}, 'player');
      },
      exitOo: () => {
        get().cameraAction('interrupt');
        pauseStory(); cancel('oo-login'); cancel('delivery'); for (const group of [...jobs.keys()]) if (group.startsWith('transfer:')) cancel(group);
        set(state => ({ oo: { ...failPending(state.oo), phase: 'stopped', loginStep: 0, error: null } })); updateReplies(); emit('oo.exited', {}, 'player');
      },
      setPresence: presence => { set(state => ({ oo: { ...state.oo, presence } })); emit('oo.presence_changed', { presence }, 'player'); },
      setDraft: (draft, conversationId = 'akai') => {
        const conversations = { ...normalizedOo(get().oo).conversations! };
        conversations[conversationId] = { ...conversations[conversationId], draft };
        set(state => ({ oo: normalizedOo({ ...state.oo, conversations }) }));
      },
      sendMessage: (conversationId = 'akai') => {
        const text = getOoConversation(get().oo, conversationId).draft.trim();
        const reply = get().oo.story?.availableReplies.find(candidate => candidate.conversationId === conversationId && isOoContactOnline(get().oo, candidate.contact) && [candidate.text, ...(candidate.aliases ?? [])].some(phrase => normalizedReply(phrase) === normalizedReply(text)));
        sendText(text, conversationId, reply, true);
      },
      cameraProgress: (shot, elapsedMs) => {
        if (shot === get().oo.camera?.shot && Number.isFinite(elapsedMs)) cameraCursor = { shot, elapsedMs };
      },
      cameraEcho: (shot, gaps) => {
        const camera = get().oo.camera;
        if (!camera || camera.mode === 'closed' || camera.phase !== 'smile' || camera.shot !== shot || camera.imitation) return;
        if (!gaps.length || gaps.length > 3 || gaps.some(ms => !Number.isInteger(ms / 50) || ms < 100 || ms > 600)) return;
        set(state => ({ oo: { ...state.oo, camera: { ...camera, imitation: [...gaps] } } }));
        emit('oo.video.echo', { mode: camera.mode, taps: gaps.length + 1 }, 'anomaly');
      },
      cameraAction: (action, shot) => {
        const oo = get().oo, prior = oo.camera ?? emptyCamera;
        if (shot !== undefined && prior.shot !== shot) return;
        if (action !== 'interrupt' && (!runtime?.story?.camera || get().phase !== 'desktop' || !['online','disconnected'].includes(oo.phase))) return;
        const online = isStoryActive() && isOoContactOnline(oo, 'akai');
        const next = changeCamera(prior, action, online);
        if (next === prior) return;
        if (next.shot !== prior.shot) cameraCursor = undefined;
        set(state => ({ oo: { ...state.oo, camera: next } }));
        const mode = next.mode === 'closed' ? prior.mode : next.mode;
        const anomaly = action === 'frozen' || action === 'smile';
        emit('oo.video.' + action, { mode, shot: next.shot, witnessed: anomaly && mode === 'call' && online },
          anomaly ? 'anomaly' : ['interrupt','leaving','inspect','typing'].includes(action) ? 'system' : 'player');
        if (action === 'interrupt') {
          if (prior.mode === 'call') get().noteStoryEvent('video-ended');
          return;
        }
        if (action === 'hangup' && prior.mode === 'call') get().noteStoryEvent('video-ended');
        if (action === 'frozen') {
          get().noteStoryEvent('video-frozen');
          if (mode === 'call' && online) get().noteStoryEvent('camera-witness');
        }
        if (action === 'typing') get().noteStoryEvent('video-typed');
        if (action === 'accept' || action === 'decline') get().noteStoryEvent('video-answered');
        if (action === 'decline') get().noteStoryEvent('video-declined');
        if (action === 'smile') get().noteStoryEvent('video-smile');
        if (action === 'accept' || action === 'hangup') updateReplies();
        const beat: CameraBeat | undefined = action === 'decline' ? 'declined' : action === 'accept' ? 'connected'
          : mode === 'call' && (action === 'smile' || action === 'typing' || action === 'frozen' || action === 'leaving' || action === 'hangup') ? action : undefined;
        if (beat && online) {
          const lines = runtime?.story?.camera?.[beat];
          retireObsoleteLines();
          noteConversationActivity('akai');
          if (lines) queueLines(`${runtime!.story!.id}:video:${beat}`, 'akai', lines, 1100);
        }
        armStory();
      },
      saveCameraStill: fileId => {
        const camera = get().oo.camera;
        if (!camera || camera.still !== 'offered' || !fileId) return;
        set(state => ({ oo: { ...state.oo, camera: { ...camera, still: 'saved', fileId } } }));
        emit('oo.video.still_saved', { fileId }, 'player');
      },
      noteStoryEvent: id => {
        if (!runtime?.story || !id) return;
        ensureStory();
        const story = get().oo.story!;
        if (story.observedEvents?.includes(id)) return;
        set(state => ({ oo: { ...state.oo, story: { ...story, observedEvents: [...(story.observedEvents ?? []), id] } } }));
        updateReplies();
      },
      readMessages: (conversationId = 'akai') => {
        const conversations = { ...normalizedOo(get().oo).conversations! }; if (!conversations[conversationId].unread) return;
        conversations[conversationId] = { ...conversations[conversationId], unread: 0 };
        set(state => ({ oo: normalizedOo({ ...state.oo, conversations }) }));
        noteConversationActivity(conversationId); armStory();
        emit('oo.messages_read', { conversationId, unread: get().oo.unread }, 'player');
      },
      sendQuickReply: (replyId, conversationId) => {
        const reply = get().oo.story?.availableReplies.find(reply => reply.id === replyId && reply.conversationId === conversationId);
        if (reply && isOoContactOnline(get().oo, reply.contact)) sendText(reply.text, conversationId, reply);
      },
      sendAttachment: attachment => {
        const wave = ['practice', 'short-recording', 'other-wave'].includes(attachment.kind);
        if (!canSend('akai') || attachment.bytes <= 0 || !(wave ? attachment.mime === 'audio/wav' : attachment.mime.startsWith('image/')) || !attachment.fileId || !/^[a-f0-9]{64}$/i.test(attachment.sha256)) return null;
        const pending = get().oo.messages.find(message => message.delivery === 'pending' && message.attachment?.fileId === attachment.fileId && message.attachment.sha256 === attachment.sha256);
        if (pending) return pending.id;
        const id = 'attachment-' + crypto.randomUUID(), saved = { ...attachment };
        set(state => ({ oo: { ...state.oo, error: null, messages: [...state.oo.messages, { id, conversationId: 'akai', sender: 'self', text: saved.name, attachment: saved, timeMs: runtime?.clock.getStoryTimeMs() ?? 0, delivery: 'pending' }] } }));
        updateReplies();
        schedule(`transfer:${id}`, 1200, () => {
          if (get().oo.messages.find(message => message.id === id)?.delivery !== 'pending') return;
          const connected = get().oo.phase === 'online' && get().network.phase === 'connected';
          set(state => ({ oo: { ...state.oo, messages: state.oo.messages.map(message => message.id === id ? { ...message, delivery: connected ? 'sent' : 'failed' } : message) } }));
          emit(connected ? 'oo.attachment_sent' : 'oo.send_failed', { messageId: id, conversationId: 'akai', fileId: saved.fileId, fileName: saved.name, kind: saved.kind }, 'player');
          if (!connected || !runtime?.story || !isOoContactOnline(get().oo, 'akai')) return;
          settleStoryTime(); const story = get().oo.story!;
          const attachmentSentAt = story.attachmentSentAt[saved.kind] === undefined ? { ...story.attachmentSentAt, [saved.kind]: story.elapsedMs } : story.attachmentSentAt;
          set(state => ({ oo: { ...state.oo, story: { ...state.oo.story!, attachmentSentAt } } }));
          retireSatisfiedCues(); retireObsoleteLines(); updateReplies(); noteConversationActivity('akai');
          const cutoff = runtime.story.attachmentRepliesBeforeCueId;
          if (!cutoff || !story.firedCueIds.includes(cutoff)) {
            const batchId = `${story.definitionId}:attachment:${id}`;
            const lines = storyBatches(runtime.story, get().oo.messages).batches.get(batchId);
            if (lines) queueLines(batchId, 'akai', lines, 1300);
          }
          armStory();
        });
        return id;
      },
      cancelAttachment: messageId => {
        const message = get().oo.messages.find(message => message.id === messageId);
        if (!message?.attachment || message.delivery !== 'pending') return;
        cancel(`transfer:${messageId}`);
        set(state => ({ oo: { ...state.oo, messages: state.oo.messages.map(message => message.id === messageId ? { ...message, delivery: 'cancelled' } : message) } }));
        updateReplies();
        armStory();
         emit('oo.attachment_cancelled', { messageId, conversationId: 'akai', fileId: message.attachment.fileId }, 'player');
      },
      setDisplay: patch => set(state => ({ display: { ...state.display, ...patch } })),
    };
  });
}

export const useComputerStore = createComputerStore();
