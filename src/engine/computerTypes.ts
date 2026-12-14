import type { GameClock } from './gameClock';
import { cast } from '../locales/cast';
import type { CameraSession, CameraBeat } from './ooVideo';

export type ComputerPhase = 'off' | 'bios' | 'boot' | 'users' | 'welcome' | 'desktop' | 'logging-off' | 'restarting' | 'standby';
export type NetworkPhase = 'disconnected' | 'dialing' | 'authenticating' | 'registering' | 'connected' | 'error';
export interface NetworkCredentials {
  username: string;
  passwordSaved: boolean;
  saveCredentials: boolean;
  scope: 'current-user' | 'all-users';
}
export interface NetworkSnapshot {
  phase: NetworkPhase;
  credentials: NetworkCredentials;
  connectedAt: number | null;
  error: string | null;
}
export type OoPresence = 'online' | 'away' | 'busy' | 'invisible';
export type OoPhase = 'stopped' | 'signed-out' | 'signing-in' | 'online' | 'disconnected';
export type OoConversationId = 'akai' | 'class-3';
export type OoAuthor = 'self' | 'akai' | 'teacher' | 'xiaoyu' | 'wanghao';
export type OoContact = Exclude<OoAuthor, 'self'>;
export type OoAttachmentKind = 'class-photo' | 'chair' | 'netcafe' | 'practice' | 'short-recording' | 'other-wave' | 'other';
export interface OoAttachment {
  fileId: string;
  name: string;
  bytes: number;
  mime: string;
  sha256: string;
  kind: OoAttachmentKind;
}
export interface OoMessage {
  id: string;
  /** Absent only in snapshots written before conversation support. */
  conversationId?: OoConversationId;
  sender: OoAuthor;
  text: string;
  timeMs: number;
  delivery: 'received' | 'sent' | 'pending' | 'failed' | 'cancelled';
  attachment?: OoAttachment;
  video?: 'request' | 'still';
  quickReplyId?: string;
}
export interface OoConversationState { draft: string; unread: number; }
export interface OoQuickReply { id: string; text: string; }
export interface OoGroupMember { id: string; name: string; contact?: OoAuthor; offlineAtMs?: number; }
export function getOoGroupMembers(state: OoSnapshot, members: readonly OoGroupMember[]) {
  return members.map(member => ({ ...member, online: state.phase === 'online' && (member.contact === 'self' || (member.contact ? isOoContactOnline(state, member.contact) : (state.story?.elapsedMs ?? 0) < (member.offlineAtMs ?? 0))) }));
}
export interface OoStoryLine {
  id: string;
  author: OoContact;
  text: string;
  /** Delay after the preceding line; the first line defaults to immediate. */
  delayMs?: number;
  offlineAfter?: OoContact;
  /** Retire a request that a completed transfer has already satisfied. */
  unlessAttachment?: OoAttachmentKind;
  requiresAttachment?: OoAttachmentKind;
  video?: OoMessage['video'];
  unlessEvent?: string;
  onlyDuringCall?: boolean;
  onlySmallVideo?: boolean;
  /** Only ask for a correction if the original request actually arrived. */
  requiresEvent?: string;
  unlessReplyGroup?: string;
  /** A fact becomes available only after this line actually arrives. */
  storyEvent?: string;
}
export type OoStoryTrigger =
  | { type: 'elapsed'; atMs: number }
  | { type: 'after-cue'; cueId: string; delayMs: number }
  | { type: 'after-attachment'; kind: OoAttachmentKind; delayMs: number };
export interface OoStoryCue {
  id: string;
  conversationId: OoConversationId;
  /** Multiple triggers are alternatives. An empty array is explicitly triggered. */
  triggers: readonly OoStoryTrigger[];
  skipAfterAttachment?: OoAttachmentKind;
  /** A later topic closes this one, even if the player left it unread. */
  beforeCueId?: string;
  /** Topic changes can wait for the preceding messages to be read. */
  waitForRead?: boolean;
  quietMs?: number;
  lines: readonly OoStoryLine[];
}
export interface OoStoryQuickReply extends OoQuickReply {
  conversationId: OoConversationId;
  /** Attachment-driven dialogue may begin before a scheduled cue. */
  afterCueId?: string;
  beforeCueId?: string;
  beforeAttachment?: OoAttachmentKind;
  requiresAttachment?: OoAttachmentKind;
  requiresEvent?: string;
  requiresEvents?: readonly string[];
  aliases?: readonly string[];
  unlessEvent?: string;
  /** Keep the response alive, but hide the prompt while the contact is on camera. */
  outsideCall?: boolean;
  onlyDuringCall?: boolean;
  contact: OoContact;
  /** Alternatives in one group can be selected only once. */
  group: string;
  /** Place the current exchange ahead of older phrases in the composer. */
  priority?: number;
  /** A delivered choice can be remembered in a different conversation later. */
  storyEvent?: string;
  response?: readonly OoStoryLine[];
  triggerCueId?: string;
}
export interface OoStoryDefinition {
  id: string;
  revision?: number;
  initialContacts: Record<OoContact, boolean>;
  camera?: Partial<Record<CameraBeat, readonly OoStoryLine[]>>;
  cues: readonly OoStoryCue[];
  /** One narrative reaction per kind, before the final conversation. */
  attachmentRepliesBeforeCueId?: string;
  attachmentReplies: Record<OoAttachmentKind, readonly OoStoryLine[]>;
  attachmentRepliesWhen?: readonly { kind: OoAttachmentKind; requiresAttachment: OoAttachmentKind; lines: readonly OoStoryLine[] }[];
  quickReplies: readonly OoStoryQuickReply[];
}
export interface OoScheduledStoryLine {
  id: string;
  batchId: string;
  conversationId: OoConversationId;
  cueId?: string;
  dueAtMs: number;
  lastInCue: boolean;
  line: OoStoryLine;
}
export interface OoStoryState {
  version: 1;
  definitionId: string;
  scriptRevision?: number;
  started?: boolean;
  observedEvents?: string[];
  /** Active QQ time only: desktop + connected + authenticated. */
  elapsedMs: number;
  firedCueIds: string[];
  completedCues: Record<string, number>;
  pending: OoScheduledStoryLine[];
  attachmentSentAt: Partial<Record<OoAttachmentKind, number>>;
  usedReplyIds: string[];
  usedReplyGroups: string[];
  availableReplies: OoStoryQuickReply[];
  lastDeliveryAtMs?: number;
  lastConversationActivityAtMs?: Partial<Record<OoConversationId, number>>;
}
export interface OoSnapshot {
  phase: OoPhase;
  account: string;
  rememberPassword: boolean;
  passwordSaved: boolean;
  autoLogin: boolean;
  presence: OoPresence;
  loginStep: number;
  error: string | null;
  /** Total unread; conversation counters are the source of truth. */
  unread: number;
  offlineMessageDelivered: boolean;
  soundEnabled: boolean;
  /** Compatibility alias for conversations.akai.draft. */
  draft: string;
  messages: OoMessage[];
  conversations?: Record<OoConversationId, OoConversationState>;
  contacts?: Record<OoContact, boolean>;
  story?: OoStoryState;
  typing?: Partial<Record<OoConversationId, OoContact>>;
  camera?: CameraSession;
}
export interface ComputerSnapshot {
  version: 1;
  phase: ComputerPhase;
  /** Distinguish the first login after boot from a login following logoff. */
  startupPending?: boolean;
  network: NetworkSnapshot;
  oo: OoSnapshot;
  display: { background: 'bliss' | 'blue' | 'teal'; showDesktopIcons: boolean; clockOffsetMs: number };
}
export interface ComputerEvent {
  type: string;
  actor: 'player' | 'system' | 'anomaly';
  payload: Record<string, string | number | boolean | null>;
}
export interface ComputerRuntime {
  clock: Pick<GameClock, 'schedule' | 'getStoryTimeMs'>;
  onEvent: (event: ComputerEvent) => void;
  /** Chapter-owned data; the generic engine never imports chapter scripts. */
  story?: OoStoryDefinition;
  /** Host input/modal guard. Rechecked before any new story line is committed. */
  canDeliver?: () => boolean;
}

export function getOoConversation(state: OoSnapshot, id: OoConversationId): OoConversationState & { messages: OoMessage[] } {
  const conversation = state.conversations?.[id] ?? { draft: id === 'akai' ? state.draft : '', unread: id === 'akai' ? state.unread : 0 };
  return { ...conversation, messages: state.messages.filter(message => (message.conversationId ?? 'akai') === id) };
}
export function isOoContactOnline(state: OoSnapshot, contact: OoContact): boolean {
  return state.phase === 'online' && state.contacts?.[contact] === true;
}
export function getOoQuickReplies(state: OoSnapshot, conversation: OoConversationId): OoQuickReply[] {
  if (state.phase !== 'online') return [];
  return (state.story?.availableReplies ?? []).filter(reply => reply.conversationId === conversation && isOoContactOnline(state, reply.contact)).map(({ id, text }) => ({ id, text }));
}
export function ooConversationTitle(id: OoConversationId): string { return id === 'class-3' ? '高三（3）班' : `与 ${cast.akai} 聊天中`; }
export function ooAuthorName(sender: OoAuthor): string {
  return cast[sender];
}

// These belong to the fictional machine. No host account or real service is contacted.
export const LOCAL_ACCOUNT = {
  broadbandUser: 'cm2008@adsl',
  broadbandPassword: '12345678',
  ooNumber: '85306172',
  ooPassword: 'xiaomo08',
} as const;
export const CH1_OFFLINE_MESSAGE = '我先下了，明天加油。';
export const CH1_OFFLINE_MESSAGE_TIME = Date.parse('2008-06-06T22:29:00+08:00');
