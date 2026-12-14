import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import type { CameraAction } from '../engine/ooVideo';
import { QqArrow, QqCheck, QqImage } from '../components/QqAssets';
import { useStableSuggestions } from '../components/useStableSuggestions';
import { OoAvatar, OoPopup, OoShow, OoStatus, useOoPopupDismiss } from './OoClient';
import { getOoConversation, getOoQuickReplies, getOoGroupMembers, type OoGroupMember, isOoContactOnline, ooAuthorName, ooConversationTitle, type OoConversationId, type OoMessage, type OoSnapshot } from '../engine/computerTypes';
import '../themes/xp/oo-client.css';
import '../themes/xp/oo-camera.css';

interface Props {
  text: string;
  state: OoSnapshot;
  storyTimeMs: number;
  active: boolean;
  groupMembers: readonly OoGroupMember[];
  conversationId?: OoConversationId;
  archive?: readonly OoMessage[];
  onDraftChange: (value: string, edited?: boolean) => void;
  onSend: () => void;
  onRead: () => void;
  onClose: () => void;
  onOpenAkai?: () => void;
  onChooseFile?: (picturesOnly: boolean) => void;
  onDropFile?: (fileId: string) => void;
  onCancelTransfer?: (messageId: string) => void;
  videoPanel?: ReactNode;
  onCamera?: (action: CameraAction) => void;
  onStill?: () => void;
  stillFile?: string;
  savingStill?: boolean;
}
const MAX_DRAFT_LENGTH = 4500;
const PREFERENCES_KEY = 'chenmo-desktop:oo:chat-preferences:v1';
interface ChatPreferences { fontSize: number; bold: boolean; color: string; sendKey: 'enter' | 'ctrl-enter'; }
const defaultPreferences: ChatPreferences = { fontSize: 12, bold: false, color: '#000000', sendKey: 'enter' };
function readPreferences(): ChatPreferences {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PREFERENCES_KEY) ?? 'null');
    if (!parsed || typeof parsed !== 'object') return defaultPreferences;
    const value = parsed as Record<string, unknown>;
    return {
      fontSize: value.fontSize === 14 || value.fontSize === 16 ? value.fontSize : 12,
      bold: value.bold === true,
      color: typeof value.color === 'string' && ['#000000', '#0000ff', '#008000', '#c00000'].includes(value.color) ? value.color : '#000000',
      sendKey: value.sendKey === 'ctrl-enter' ? 'ctrl-enter' : 'enter',
    };
  } catch { return defaultPreferences; }
}
const faces = [{ label: '微笑', image: 'smile' }, { label: '握手', image: 'handshake' }, { label: '再见', image: 'bye' }, { label: '疑问', image: 'question' }, { label: '大笑', image: 'laugh' }, { label: '加油', image: 'strong' }];
const storyTime = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const storyDate = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });
function closeOnEscape(event: KeyboardEvent, close: () => void) {
  if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
  event.preventDefault(); event.stopPropagation(); close();
}
function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} 字节`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Each real conversation owns its transcript, draft and read state. */
export function OOChat({ text, archive, state, storyTimeMs, active, groupMembers, conversationId = 'akai', onDraftChange, onSend, onRead, onClose, onOpenAkai, onChooseFile, onDropFile, onCancelTransfer, videoPanel, onCamera, onStill, stillFile, savingStill }: Props) {
  const root = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null);
  const requestedRead = useRef<string | null>(null), composing = useRef(false);
  const nextCaret = useRef<number | null>(null);
  const [following, setFollowing] = useState(true);
  const [popup, setPopup] = useState<'font' | 'faces' | 'send' | 'tools' | 'phrases' | 'video' | null>(null);
  const [history, setHistory] = useState(false), [query, setQuery] = useState('');
  const [preferences] = useState(readPreferences);
  const [fontSize, setFontSize] = useState(preferences.fontSize), [bold, setBold] = useState(preferences.bold), [color, setColor] = useState(preferences.color);
  const [sendKey, setSendKey] = useState<ChatPreferences['sendKey']>(preferences.sendKey);
  useEffect(() => { try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ fontSize, bold, color, sendKey })); } catch { /* Preferences remain usable when browser storage is unavailable. */ } }, [fontSize, bold, color, sendKey]);
  const [notice, setNotice] = useState<string | null>(null), [dragging, setDragging] = useState(false);
  const conversation = getOoConversation(state, conversationId);
  const conversationDate = storyDate.format(storyTimeMs).replaceAll('/', '-');
  const group = conversationId === 'class-3', online = state.phase === 'online';
  const akaiOnline = isOoContactOnline(state, 'akai');
  const canTransfer = !group && online && akaiOnline;
  const camera = group ? undefined : state.camera;
  const watching = !!videoPanel;
  const canPreview = !history && following && !conversation.draft;
  const { preview, previewProps, menuItems: quickReplies } = useStableSuggestions(
    conversationId, getOoQuickReplies(state, conversationId), active && canPreview, active && (popup === 'phrases' || popup === 'video'),
  );
  const callPhrase = quickReplies.find(reply => reply.id === 'call-me');
  const showPhrases = canPreview && preview.length > 0;
  const typing = online && active ? state.typing?.[conversationId] : undefined;
  const roster = getOoGroupMembers(state, groupMembers).sort((a, b) => Number(b.online) - Number(a.online));
  const onlineMembers = roster.filter(member => member.online).length;
  const past = useMemo(() => archive?.filter(message => message.conversationId === conversationId).map(message => ({
    id: message.id, name: ooAuthorName(message.sender), date: storyDate.format(message.timeMs).replaceAll('/', '-'),
    time: storyTime.format(message.timeMs), body: message.text, self: message.sender === 'self',
  })) ?? [], [archive, conversationId]);
  const oldMessages = useMemo(() => (conversationId === 'akai' ? text : '').split('\n\n').filter(Boolean).map((message, index) => {
    const matched = /^(.*?)\s+(\d{2}:\d{2})：([\s\S]*)$/.exec(message);
    return matched ? { id: `history-${index}`, name: matched[1], time: matched[2], body: matched[3], self: matched[1] === '陈默' } : { id: `history-${index}`, name: '', time: '', body: message, self: false };
  }), [conversationId, text]);
  const latestIncomingId = [...conversation.messages].reverse().find(message => message.sender !== 'self')?.id;
  const latest = conversation.messages.at(-1);
  const latestTransferId = latest?.attachment && latest.delivery === 'pending' ? latest.id : undefined;
  const browsing = history || !following;
  const readIfVisible = useCallback(() => {
    const area = scroller.current;
    const readKey = `${conversationId}:${latestIncomingId}`;
    if (!active || browsing || !area || area.getClientRects().length === 0 || conversation.unread === 0 || !latestIncomingId || requestedRead.current === readKey) return;
    const row = [...area.querySelectorAll<HTMLElement>('[data-live-message]')].find(element => element.dataset.liveMessage === latestIncomingId);
    if (!row) return;
    const view = area.getBoundingClientRect(), bounds = row.getBoundingClientRect();
    if (bounds.bottom <= view.bottom + 1 && bounds.bottom >= view.top + 5 && bounds.top < view.bottom) { requestedRead.current = readKey; onRead(); }
  }, [active, browsing, conversation.unread, conversationId, latestIncomingId, onRead]);
  useOoPopupDismiss(popup !== null, root, () => setPopup(null));
  // A file picker can be cancelled. Only a real outgoing transfer brings its controls into view.
  useLayoutEffect(() => {
    if (latestTransferId) { setFollowing(true); setHistory(false); }
  }, [latestTransferId]);
  useLayoutEffect(() => {
    if (active && !browsing && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [active, browsing, latest?.id, latest?.delivery, text, watching, camera?.enlarged, camera?.request, camera?.still, showPhrases]);
  useLayoutEffect(() => { readIfVisible(); }, [readIfVisible]);
  useLayoutEffect(() => {
    const area = input.current;
    if (nextCaret.current === null || !area) return;
    area.focus();
    area.setSelectionRange(nextCaret.current, nextCaret.current);
    nextCaret.current = null;
  }, [conversation.draft, popup]);

  function returnToLatest() {
    setHistory(false);
    setFollowing(true);
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }
  function send() {
    if (composing.current || !conversation.draft.trim()) { input.current?.focus(); return; }
    if (!online) { setNotice('网络连接已断开，消息没有发送。'); input.current?.focus(); return; }
    returnToLatest(); setPopup(null); setNotice(null); onSend(); input.current?.focus();
  }
  function chooseFile(picturesOnly = false) { setPopup(null); setNotice(null); if (canTransfer) onChooseFile?.(picturesOnly); }
  function cameraCommand(action: CameraAction) {
    setPopup(null); setHistory(false); returnToLatest(); onCamera?.(action);
    if (action === 'accept') input.current?.focus();
  }
  function videoMessage(kind: OoMessage['video']) {
    if (kind === 'request') {
      const waiting = camera?.request === 'waiting';
      return <div className="oo-video-offer"><QqImage name="toolbar-video" width={24} height={24}/>
        {waiting && !watching && canTransfer ? <>
          <button type="button" aria-label="接受视频邀请" className="oo-camera-accept" onClick={() => cameraCommand('accept')}/>
          <button type="button" className="oo-client-link" onClick={() => cameraCommand('decline')}>拒绝</button></>
        : <span>{waiting && watching ? '请先关闭本地预览。' : camera?.request === 'declined' ? '您已拒绝对方的视频邀请。' : camera?.request === 'accepted' ? camera.mode === 'call' ? '已建立视频连接。' : '视频聊天已结束。' : '视频请求已失效。'}</span>}
      </div>;
    }
    if (kind === 'still') return <div className="oo-video-offer"><QqImage name="format-picture" width={18} height={18}/>
      {camera?.still === 'offered' ? <><span>视频截图.jpg</span>
        <button type="button" className="oo-client-link" disabled={!online || savingStill} onClick={onStill}>{savingStill ? '正在接收…' : '接收'}</button>
        <button type="button" className="oo-client-link" disabled={savingStill} onClick={() => cameraCommand('dismissStill')}>拒绝</button></>
      : camera?.still === 'saved' && stillFile ? <><span>{stillFile}</span><button type="button" className="oo-client-link" onClick={onStill}>打开图片</button></>
      : <span>{camera?.still === 'declined' ? '您已拒绝接收文件。' : '文件已被移动或删除。'}</span>}
    </div>;
    return null;
  }
  function acceptDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); event.stopPropagation(); setDragging(false);
    // Explorer supplies a stable game-file ID; host files are never accepted here.
    if (event.dataTransfer.files.length || !event.dataTransfer.types.includes('text/plain')) return;
    if (!canTransfer) { setNotice(online ? '对方已离线，文件没有发送。' : '网络连接已断开，文件没有发送。'); return; }
    const id = event.dataTransfer.getData('text/plain').trim();
    if (id) { setNotice(null); onDropFile?.(id); }
  }
  function insertInDraft(insertion: string) {
    const area = input.current;
    if (!area || composing.current) return;
    const { selectionStart: start, selectionEnd: end, value } = area;
    const next = value.slice(0, start) + insertion + value.slice(end);
    setPopup(null);
    if (next.length > MAX_DRAFT_LENGTH) {
      setNotice(`每条消息最多 ${MAX_DRAFT_LENGTH} 个字符，未插入内容。`);
      area.focus();
      return;
    }
    nextCaret.current = start + insertion.length;
    setNotice(null);
    onDraftChange(next, watching && !history && active);
  }
  function attachment(message: OoMessage, compact: boolean) {
    const file = message.attachment;
    if (!file) return null;
    const status = message.delivery === 'pending' ? '正在发送文件…' : message.delivery === 'cancelled' ? '文件传输已取消。' : message.delivery === 'failed' ? '文件发送失败。' : '文件发送完成。';
    return <div className={`oo-file-transfer ${message.delivery}`} data-transfer-id={compact ? undefined : message.id} aria-label={`文件传输：${file.name}`}>
      {!compact && <QqImage name={file.mime.startsWith('image/') ? 'format-picture' : 'toolbar-file'} width={24} height={24} />}
      <div><b>{file.name}</b><small>{fileSize(file.bytes)}</small><span role={compact ? undefined : 'status'}>{status}</span>
        {message.delivery === 'pending' && !compact && <progress aria-label={`${file.name} 发送进度`} />}
      </div>
      {message.delivery === 'pending' && !compact && onCancelTransfer && <button type="button" className="oo-client-link" onClick={() => onCancelTransfer(message.id)}>取消传输</button>}
    </div>;
  }
  const search = history ? query.trim().toLowerCase() : '';
  const matchingPast = !search ? past : past.filter(message => `${message.name} ${message.date} ${message.time} ${message.body}`.toLowerCase().includes(search));
  const matchingOld = !search ? oldMessages : oldMessages.filter(message => `${message.name} ${message.time} ${message.body}`.toLowerCase().includes(search));
  const matchingLive = !search ? conversation.messages : conversation.messages.filter(message => `${ooAuthorName(message.sender)} ${storyTime.format(message.timeMs)} ${message.text} ${message.attachment?.name ?? ''}`.toLowerCase().includes(search));
  const searchCount = matchingPast.length + matchingOld.length + matchingLive.length;
  const transcript = (compact = false) => <>
    {(compact ? matchingPast : past).map((message, index, rows) => <div key={message.id} data-archive={message.id}>
      {rows[index - 1]?.date !== message.date && <div className="oo-history-divider">{message.date}</div>}
      <article className={`oo-message ${message.self ? 'self' : ''}`}><header>{message.name}<time>{message.time}</time></header><p>{message.body}</p></article>
    </div>)}
    {!!past.length && (!compact || matchingLive.length + matchingOld.length > 0) && <div className="oo-history-divider">{conversationDate}</div>}
    {(compact ? matchingOld : oldMessages).map(message => <article key={message.id} className={`oo-message ${message.self ? 'self' : ''}`}>
      {message.name && <header>{message.name}<time>{message.time}</time></header>}<p>{message.body}</p>
    </article>)}
    {!compact && !group && <div className="oo-history-divider">{oldMessages.length ? '以上是历史消息' : '未找到本地聊天记录文件。'}</div>}
    {(compact ? matchingLive : conversation.messages).map(message => <article key={message.id} data-live-message={compact ? undefined : message.id} data-author={message.sender} className={`oo-message oo-live-message ${message.sender === 'self' ? 'self' : ''}`}>
      <header>{ooAuthorName(message.sender)}<time>{storyTime.format(message.timeMs)}</time></header>
      {message.text && !message.attachment && <p>{message.text}</p>}
      {!compact && message.video && videoMessage(message.video)}
      {attachment(message, compact)}
      {message.sender === 'self' && !message.attachment && <small className={`oo-delivery ${message.delivery}`}>{message.delivery === 'pending' ? '正在发送…' : message.delivery === 'failed' ? '消息发送失败，网络连接已断开。' : message.delivery === 'cancelled' ? '消息已取消。' : '消息已发送。'}</small>}
    </article>)}
  </>;
  return <div ref={root} className={`oo-chat oo-client oo-conversation ${group ? 'oo-group-conversation' : ''} ${dragging ? 'oo-dragging-file' : ''}`} data-conversation-id={conversationId} aria-label={ooConversationTitle(conversationId)}
    onClick={event => event.stopPropagation()} onKeyDown={event => { if (popup) closeOnEscape(event, () => setPopup(null)); else if (notice) closeOnEscape(event, () => setNotice(null)); }}
    onDragOver={event => { if (!group && onDropFile && event.dataTransfer.types.includes('text/plain') && !event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = canTransfer ? 'copy' : 'none'; setDragging(canTransfer); } }}
    onDragLeave={event => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
    onDrop={event => { if (!group && onDropFile) acceptDrop(event); }}>
    <div className="oo-tabs"><button type="button" className="selected">聊天</button><button type="button" disabled>娱乐</button><button type="button" disabled>应用</button><button type="button" aria-expanded={popup === 'tools'} data-oo-trigger onClick={() => setPopup(popup === 'tools' ? null : 'tools')}>工具</button>{popup === 'tools' && <OoPopup label="聊天工具" className="oo-chat-tools-menu"><button type="button" role="menuitem" onClick={() => { setHistory(value => !value); setPopup(null); }}>查看聊天记录</button><button type="button" role="menuitem" onClick={() => { setPopup('font'); }}>字体设置</button><button type="button" role="menuitem" onClick={() => { setPopup('send'); }}>发送按键</button></OoPopup>}</div>
    <div className="oo-quickbar oo-chat-toolbar"><button type="button" disabled title="短信服务不可用"><QqImage name="toolbar-sms" width={24} height={24} />短信</button>
      <button type="button" disabled={group || !onCamera} data-oo-trigger aria-expanded={popup === 'video'} title={group ? '群视频不可用' : '视频设置'} onClick={() => setPopup(popup === 'video' ? null : 'video')}><QqImage name="toolbar-video" width={24} height={24} />视频<QqArrow /></button>
      {popup === 'video' && <OoPopup label="视频设置" className="oo-video-menu">
        {callPhrase && !watching && !conversation.draft && <button role="menuitem" type="button" onClick={() => insertInDraft(callPhrase.text)}>插入“{callPhrase.text}”</button>}
        {camera?.request === 'waiting' && canTransfer && !watching && <button role="menuitem" type="button" onClick={() => cameraCommand('accept')}>接受视频邀请</button>}
        {watching && <button role="menuitem" type="button" onClick={() => cameraCommand(camera?.enlarged ? 'shrink' : 'expand')}>{camera?.enlarged ? '缩小' : '放大'}我的视频</button>}
        <button type="button" role="menuitem" onClick={() => cameraCommand(watching ? 'hangup' : 'test')}>{watching ? camera?.mode === 'call' ? '挂断视频' : '关闭预览' : '视频设置　－　本地预览'}</button>
      </OoPopup>}
      <button type="button" disabled title="语音通话不可用"><QqImage name="toolbar-voice" width={24} height={24} />语音<QqArrow /></button><button type="button" disabled={!canTransfer || !onChooseFile} title={group ? '群文件传输不可用' : canTransfer ? '发送图片或 WAV 录音' : '对方离线或网络连接已断开'} onClick={()=>chooseFile()}><QqImage name="toolbar-file" width={24} height={24} />传文件<QqArrow /></button><button type="button" disabled title="邀请功能不可用"><QqImage name="toolbar-invite" width={24} height={24} />邀请</button></div>
    <div className="oo-contact-row">{group ? <QqImage name="toolbar-invite" width={19} height={19} /> : <OoAvatar person="akai" size={19} offline={!akaiOnline} />}<span>{group ? '高三（3）班' : ooAuthorName('akai')} <small>（{group ? `${onlineMembers}/${roster.length} 人在线` : akaiOnline ? '在线' : '离线'}）</small></span><span className="oo-chat-date" role={typing ? 'status' : undefined}>{typing ? (group ? ooAuthorName(typing) + '正在输入…' : '对方正在输入…') : conversationDate}</span></div>
    {!online && <div className="oo-chat-connection" role="status">网络连接已断开，聊天记录仍可查看。</div>}
    <div className="oo-workspace"><div className="oo-main-col">
      <div ref={scroller} className="oo-history" aria-label="聊天消息" tabIndex={0} onScroll={event => {
        const area = event.currentTarget;
        setFollowing(area.scrollHeight - area.scrollTop - area.clientHeight <= 2);
      }}>{transcript()}</div>
      {browsing && <button className="oo-back-to-latest" type="button" onClick={returnToLatest}>
        <span aria-live="polite">{conversation.unread > 0 ? `${conversation.unread} 条新消息` : '返回最新消息'}</span><QqArrow />
      </button>}
      <div className="oo-format-bar"><button type="button" className="oo-font-tool" aria-label="字体设置" title="字体设置" aria-expanded={popup === 'font'} data-oo-trigger onClick={() => setPopup(popup === 'font' ? null : 'font')}><QqImage name="format-font" width={16} height={16} /></button><button type="button" className="oo-emoticon-trigger" title="选择表情" aria-label="选择表情" aria-expanded={popup === 'faces'} data-oo-trigger onClick={() => setPopup(popup === 'faces' ? null : 'faces')}><QqImage name="format-face" width={16} height={16} /></button><button type="button" disabled title="音乐服务不可用" aria-label="音乐"><QqImage name="format-music" width={16} height={16} /></button><button type="button" disabled title="窗口抖动不可用" aria-label="窗口抖动"><QqImage name="format-shake" width={16} height={16} /></button><button type="button" disabled={!canTransfer || !onChooseFile} title={canTransfer ? '发送图片' : '对方离线或网络连接已断开'} aria-label="发送图片" onClick={()=>chooseFile(true)}><QqImage name="format-picture" width={16} height={16} /></button>{quickReplies.length > 0 && <button type="button" className="oo-phrase-trigger" aria-label="常用语" aria-expanded={popup === 'phrases'} data-oo-trigger onClick={() => setPopup(popup === 'phrases' ? null : 'phrases')}>常用语<QqArrow /></button>}
        {popup === 'phrases' && quickReplies.length > 0 && <OoPopup label="常用语" className="oo-phrase-menu">{quickReplies.map(reply => <button type="button" role="menuitem" key={reply.id} data-quick-reply={reply.id} onClick={() => insertInDraft(reply.text)}>{reply.text}</button>)}</OoPopup>}
        <span className="oo-format-spacer" /><button type="button" className="oo-history-toggle" aria-pressed={history} onClick={() => setHistory(value => !value)}>消息记录(H)</button>
        {popup === 'font' && <div className="oo-compose-popup oo-font-popup" role="dialog" aria-label="字体设置" data-oo-popup><label>字号 <select aria-label="聊天输入字号" value={fontSize} onChange={event => setFontSize(Number(event.target.value))}><option value={12}>12</option><option value={14}>14</option><option value={16}>16</option></select></label><label><input type="checkbox" checked={bold} onChange={event => setBold(event.target.checked)} />粗体</label><label>颜色 <select aria-label="聊天输入颜色" value={color} onChange={event => setColor(event.target.value)}><option value="#000000">黑色</option><option value="#0000ff">蓝色</option><option value="#008000">绿色</option><option value="#c00000">红色</option></select></label><button type="button" className="xp-button" onClick={() => { setPopup(null); input.current?.focus(); }}>确定</button></div>}
        {popup === 'faces' && <div className="oo-compose-popup oo-face-popup" role="dialog" aria-label="选择表情" data-oo-popup>{faces.map(face => <button type="button" key={face.label} title={face.label} aria-label={face.label} onClick={() => insertInDraft(`[${face.label}]`)}><QqImage name={`face-${face.image}`} width={24} height={24} /></button>)}</div>}
      </div>
      {showPhrases && <div className="oo-phrase-preview" aria-label="插入常用语" {...previewProps}><span>插入</span>{preview.map(reply => <button type="button" className="oo-client-link" data-phrase={reply.id} key={reply.id} title={'插入：'+reply.text} onClick={() => insertInDraft(reply.text)}>{reply.text}</button>)}</div>}
      <textarea ref={input} className="oo-compose-input" aria-label="聊天输入区" data-foley={watching && !history ? 'video' : undefined} value={conversation.draft} maxLength={MAX_DRAFT_LENGTH} style={{ fontSize, fontWeight: bold ? 'bold' : 'normal', color }} onChange={event => { onDraftChange(event.target.value, !history && watching && active); setNotice(null); }} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }} onKeyDown={event => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing || composing.current || event.keyCode === 229) return;
        const command = event.ctrlKey || event.metaKey;
        if ((sendKey === 'enter' && !event.shiftKey && !command) || (sendKey === 'ctrl-enter' && command && !event.shiftKey)) { event.preventDefault(); event.stopPropagation(); send(); }
      }} />
      {notice && <div className="oo-chat-local-notice" role="status">{notice}<button type="button" aria-label="关闭消息提示" onClick={() => setNotice(null)}><QqImage name="caption-close-normal" width={15} height={12} /></button></div>}
    </div>
    {watching && <div className="oo-camera-slot" hidden={history}>{videoPanel}</div>}
    {history ? <aside className="oo-client-history" aria-label="消息记录"><header>消息记录<button type="button" aria-label="收起消息记录" onClick={() => setHistory(false)}><QqImage name="caption-close-normal" width={15} height={12} /></button></header><input aria-label="查找聊天记录" placeholder="查找记录" value={query} onChange={event => setQuery(event.target.value)} /><div>{searchCount ? transcript(true) : <p className="oo-roster-empty">{search ? '未找到相关记录' : '暂无消息记录'}</p>}</div><footer>{searchCount} 条记录</footer></aside>
      : group ? <aside className="oo-group-members" aria-label="群成员"><header><QqArrow />群成员（{onlineMembers}/{roster.length}）</header><ul>{roster.map(member => {
        const row = <><OoAvatar person={member.contact ?? 'akai'} size={19} offline={!member.online} /><span>{member.name}</span><OoStatus presence="online" offline={!member.online} /></>;
        return <li key={member.id} data-member={member.id} className={member.online ? 'online' : 'offline'}>
          {member.contact === 'akai' && onOpenAkai ? <button type="button" title={`双击与${member.name}聊天`} aria-label={`与${member.name}聊天`} onDoubleClick={onOpenAkai} onClick={event => { if (!event.detail) onOpenAkai(); }}>{row}</button> : row}
        </li>;
      })}</ul></aside>
        : watching ? null : <aside className="oo-side-col oo-client-shows"><OoShow name="对方形象" /><OoShow name="我的形象" /></aside>}
    </div>
    <footer className="oo-chat-footer"><span>查看聊天记录请点击工具条右侧按钮</span><button className="xp-button" type="button" onClick={onClose}>关闭(C)</button><div className="oo-send-split"><button className="xp-button oo-send-default" type="button" disabled={!conversation.draft.trim()} onClick={send}>发送(S)</button><button className="xp-button oo-send-arrow" type="button" aria-label="发送按键设置" aria-expanded={popup === 'send'} data-oo-trigger onClick={() => setPopup(popup === 'send' ? null : 'send')}><QqArrow /></button>{popup === 'send' && <OoPopup label="发送按键" className="oo-send-menu"><button type="button" role="menuitemradio" aria-checked={sendKey === 'enter'} onClick={() => { setSendKey('enter'); setPopup(null); }}>按 Enter 键发送<QqCheck checked={sendKey === 'enter'} /></button><button type="button" role="menuitemradio" aria-checked={sendKey === 'ctrl-enter'} onClick={() => { setSendKey('ctrl-enter'); setPopup(null); }}>按 Ctrl+Enter 键发送<QqCheck checked={sendKey === 'ctrl-enter'} /></button></OoPopup>}</div></footer>
  </div>;
}
