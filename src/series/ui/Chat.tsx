import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useStableSuggestions } from '../../components/useStableSuggestions';
import type { Message, PhotoId } from '../core/types';
import type { ChatProps, Contact } from './contracts';
import { Avatar, Glyph, QqArt, type GlyphName } from './chat/Artwork';
import { dayLabel, isGroup, isMine, labelOf, matchPhrase, mergeEffects, outgoing, timeLabel, timeline } from './chat/conversation';
import './chat/chat.css';

type Variant = NonNullable<ChatProps['variant']>;
type Panel = 'phrases' | 'faces' | 'font' | 'more' | 'paste' | 'send' | null;
type Browse = 'chat' | 'contacts' | 'records' | 'files' | 'saved';
const variants = { xp: 'qq08', win7: 'qq12', win8: 'qq14', win10: 'wechat', win11: 'wechat4' } as const;
const faces = { 微笑: 'smile', 握手: 'handshake', 再见: 'bye', 疑问: 'question', 大笑: 'laugh', 加油: 'strong' };
const photoNames: Record<PhotoId, string> = {
  night: '社团夜拍', original: '相机原片', soft: '柔化副本', faded: '旧照片副本', room: '房间照片',
  sunset: '晚霞', trip: '出游照片', dinner: '晚餐', campus: '校园', couple: '双人照', family: '全家福', chair: '椅子照片', class: '班级合照',
};
const folderNames = { records:'聊天记录', files:'文件', saved:'收藏' };
const filterText = (text: string, query: string) => text.toLowerCase().includes(query.trim().toLowerCase());
const isFile = (message: Message) => message.photo || /^(?:\[文件\]|发送文件：)|\.(?:pdf|docx?|xlsx?|txt|rar|jpg|png)$/i.test(message.text);
const isArchive = (message: Message) => message.id.startsWith('archive-');

function MessageText({text}: {text: string}) {
  return text.split(/(\[(?:微笑|握手|再见|疑问|大笑|加油)\])/g).map((part, i) => {
    const face = faces[part.slice(1, -1) as keyof typeof faces];
    return face && part.startsWith('[') && part.endsWith(']')
      ? <img key={i} alt={part} src={`/assets/themes/xp/qq2008/face-${face}.png`} width={20} height={20}/> : part;
  });
}

function QqSide({group, members, name, choose}: {group: boolean; members: string[]; name: string; choose: (member: string) => void}) {
  if (group) return <aside className="series-chat__qq-show" aria-label="群成员">
    <section><header><QqArt name="arrow-down" size={7}/> 群成员</header>
      <ul>{members.map(member => <li key={member}><button type="button" onClick={()=>choose(member)}><Avatar name={member} qq/>{member}</button></li>)}</ul>
    </section>
  </aside>;
  return <aside className="series-chat__qq-show" aria-label="QQ秀">
    {['对方形象','我的形象'].map((label,i) => <section key={label}>
      <header><QqArt name="arrow-down" size={7}/>{label}</header>
      <img src="/assets/themes/xp/qq2008/qq-show-male.png" alt={`${i ? '我的' : name+'的'} QQ 秀`} draggable={false}/>
    </section>)}
  </aside>;
}

/** An app can supply its own file picker. The generic composer never enumerates
 * the story's photo catalogue: availability belongs to the current chapter. */
export function Chat(props: ChatProps) {
  const { ctx, choices = [], history = [], readOnly = false } = props;
  const { state } = ctx;
  const variant: Variant = props.variant ?? variants[ctx.era];
  const qq = variant.startsWith('qq'), xp = variant === 'qq08', classic = xp || variant === 'qq12';
  const contacts = props.contacts?.length ? props.contacts : [props];
  const [active, setActive] = useState(props.thread);
  const [panel, setPanel] = useState<Panel>(null);
  const [browse, setBrowse] = useState<Browse>('chat');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [ctrlSend, setCtrlSend] = useState(false);
  const [font, setFont] = useState({size: 12, color:'#111111', bold:false});
  const [menu, setMenu] = useState<{x:number; y:number; message:Message}>();
  const [selectedProfile, setSelectedProfile] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const composing = useRef(false);
  const follow = useRef(true);
  const [scrolled, setScrolled] = useState(false);
  const contact = contacts.find(c => c.thread === active) ?? contacts.find(c => c.thread === props.thread) ?? contacts[0];
  const {thread, name} = contact;
  const app = contact.app ?? props.app ?? thread;
  const current = state.threads[thread];
  const messages = current?.messages ?? [], draft = current?.draft ?? '';
  const focused = ctx.focused === app || ctx.focused === thread;
  const group = isGroup(contact);
  const online = state.online && !contact.offline;
  const records = browse !== 'chat' && browse !== 'contacts';
  const previewing = browse === 'contacts';
  const canPreview = classic && !draft && !readOnly;
  const { preview, previewProps, menuItems } = useStableSuggestions(
    thread, choices.map(labelOf), focused && canPreview && !previewing, focused && panel === 'phrases',
  );
  const profile = contacts.find(c => c.thread === selectedProfile) ?? contact;
  const savedKey = `c${state.chapter}.chat.saved.${thread}`;
  const saved = ctx.list(savedKey);
  const all = timeline(thread,history,messages);
  const members = Array.from(new Set([...all.map(m => m.from), '陈默']));
  const visible = records ? all.filter(m => (browse !== 'files' || isFile(m)) && (browse !== 'saved' || saved.includes(m.id)) && filterText(`${m.from} ${m.text} ${m.at}`,query)) : all;
  const filtered = contacts.filter(c => filterText(`${c.name} ${c.subtitle ?? ''} ${c.thread}`,search));
  const typing = online && (props.typing || state.queue.some(t => t.id.startsWith('chat-reply-') && t.remaining < 2200 && t.effect.message && !Array.isArray(t.effect.message) && t.effect.message.thread === thread));

  useEffect(() => { setActive(props.thread); }, [props.thread]);
  useLayoutEffect(() => {
    setMenu(undefined); setPanel(null); setNotice('');
  }, [thread]);
  useLayoutEffect(() => {
    setScrolled(false);
    composing.current = false; follow.current = true;
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [thread, browse]);
  useLayoutEffect(() => {
    // A minimized window has no scrollable box. Restore the last line once
    // the window regains focus, unless the reader scrolled up on purpose.
    if (browse === 'chat' && follow.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [browse, thread, visible.length, typing, focused]);
  useEffect(() => {
    if (focused && browse === 'chat' && !scrolled && current?.unread && !ctx.paused) ctx.act({read:thread});
  }, [browse, ctx, current?.unread, focused, scrolled, thread]);
  useEffect(() => {
    if (!panel && !menu) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Element && root.current?.contains(event.target) && event.target.closest('[data-chat-popup], [data-chat-toggle]')) return;
      setPanel(null); setMenu(undefined);
    };
    document.addEventListener('pointerdown',close);
    return () => document.removeEventListener('pointerdown',close);
  },[menu,panel]);

  function switchView(view: Browse) {
    setPanel(null); setMenu(undefined); setQuery(''); setBrowse(view);
    if (view === 'contacts') { setSearch(''); setSelectedProfile(thread); }
  }
  function latest() {
    switchView('chat'); follow.current = true; setScrolled(false);
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }
  function choose(next: Contact) {
    setActive(next.thread); setSearch(''); latest(); setNotice('');
    if (next.thread !== thread) {
      if (props.onSelect) props.onSelect(next.thread);
      else if (next.app && next.app !== app) ctx.open(next.app);
    }
    if (state.threads[next.thread]?.unread) ctx.act({ read: next.thread });
  }
  function toggle(next: Panel) { setMenu(undefined); setPanel(panel === next ? null : next); }
  function edit(text: string) {
    if (readOnly) return;
    setNotice('');
    ctx.act(mergeEffects({draft:{thread,text}}, props.onDraft?.(text)));
  }
  function insert(text: string) {
    const area = input.current;
    if (!area || composing.current || readOnly) return;
    const {selectionStart:start,selectionEnd:end} = area;
    edit(draft.slice(0,start)+text+draft.slice(end)); setPanel(null); setMenu(undefined);
    requestAnimationFrame(() => {
      if (area.isConnected) { area.focus(); area.setSelectionRange(start + text.length, start + text.length); }
    });
  }
  function send() {
    if (readOnly || composing.current || !draft.trim()) return;
    if (!online) { setNotice(state.online ? '对方已离线' : '网络已断开，消息没有发送。'); return; }
    const extra = props.onSend?.(draft);
    if (extra === false) { input.current?.focus(); return; }
    const phrase = matchPhrase(choices, draft);
    ctx.act(mergeEffects(outgoing(state,contact,draft,qq ? 'qq' : 'wechat',phrase),extra));
    setNotice(''); latest(); input.current?.focus();
  }
  function paste() {
    if (readOnly) return;
    const effect = props.onPaste?.();
    if (effect) ctx.act(effect);
    setPanel(null); input.current?.focus();
  }
  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    const ctrl = event.ctrlKey || event.metaKey;
    if (ctrl && event.key.toLowerCase() === 'v') { event.preventDefault(); if (!event.repeat) paste(); return; }
    if (event.key !== 'Enter' || event.shiftKey || composing.current || event.nativeEvent.isComposing) return;
    if (ctrlSend !== ctrl) { if (ctrl) { event.preventDefault(); insert('\n'); } return; }
    event.preventDefault(); if (!event.repeat) send();
  }
  function messageMenu(message: Message, x: number, y: number) {
    const element = transcript.current?.parentElement;
    if (!element) return;
    const bounds = element.getBoundingClientRect();
    setPanel(null);
    setMenu({ x:Math.max(2,Math.min((x-bounds.left)*element.clientWidth/bounds.width,element.clientWidth-144)),
      y:Math.max(2,Math.min((y-bounds.top)*element.clientHeight/bounds.height,element.clientHeight-90)),message });
  }
  function escape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
    if (panel || menu) { setMenu(undefined); setPanel(null); }
    else if (browse !== 'chat') latest();
    else if (search) setSearch('');
    else return;
    event.preventDefault(); event.stopPropagation();
  }
  function navButton(view: Browse, label: string, icon: GlyphName) {
    return <button type="button" aria-label={label} title={label} aria-current={browse===view ? 'page' : undefined} onClick={()=>switchView(view)}><Glyph name={icon}/></button>;
  }
  function rosterItem(c: Contact) {
    const t = state.threads[c.thread];
    const last = props.historyFor ? timeline(c.thread,props.historyFor(c.thread),t?.messages??[]).at(-1) : t?.messages.at(-1);
    const unread = t?.unread ?? 0;
    const selected = c.thread === (previewing ? profile.thread : thread);
    const showDraft = !qq && !selected && !!t?.draft;
    const subtitle = qq || previewing ? c.subtitle : showDraft ? t.draft : (last?.text || (last?.photo ? '[图片]' : c.subtitle));
    return <button key={c.thread} type="button" data-contact={c.thread} className={`series-chat__contact${selected?' is-selected':''}`}
      aria-current={selected?'true':undefined} title={c.name} onClick={()=>previewing ? setSelectedProfile(c.thread) : choose(c)}>
      <Avatar name={c.name} qq={qq} muted={qq && (c.offline || !state.online)}/>
      <span className="series-chat__contact-copy"><strong>{c.name}</strong>
        {!xp && <small>{showDraft && <em>[草稿] </em>}{subtitle}</small>}
      </span>
      {xp && selected && <small>（{!online?'离线':props.subtitle?.includes('离线')?props.subtitle:group?'群聊':'在线'}）</small>}
      {!qq && !previewing && last && <time title={`${dayLabel(last.at)} ${timeLabel(last.at)}`}>{dayLabel(last.at)===dayLabel(state.at)?timeLabel(last.at):dayLabel(last.at).slice(5).replace('-','/')}</time>}
      {unread > 0 && <span className="series-chat__unread" aria-label={`${unread} 条未读消息`}>{unread > 99 ? '99+' : unread}</span>}
    </button>;
  }
  const contactsBar = <aside className="series-chat__people" aria-label={qq?'QQ联系人':'微信联系人'}>
    {!xp && <>
      {qq && <div className="series-chat__profile"><Avatar name="陈默" qq/><strong>陈默</strong><QqArt name={state.online?'status-online':'status-offline'} size={14}/></div>}
      <div className="series-chat__search"><label><Glyph name="search"/><input type="search" aria-label="搜索联系人" placeholder={qq?'查找联系人':'搜索'} value={search} onChange={e=>setSearch(e.target.value)}/></label>
        {!qq && <button type="button" aria-label="选择聊天联系人" title="选择聊天联系人" onClick={()=>switchView('contacts')}><Glyph name="add"/></button>}
      </div>
    </>}
    <div className="series-chat__contact-list" aria-label="联系人">{filtered.map(rosterItem)}
      {!filtered.length && <p className="series-chat__empty">没有找到联系人</p>}
    </div>
    {xp && <span className="series-chat__date">{typing?'对方正在输入…':dayLabel(state.at)}</span>}
  </aside>;

  const header = xp ? <div className="series-chat__qq-ribbon">
    <nav className="series-chat__qq-tabs" aria-label="QQ功能">
      <button type="button" className="is-current" onClick={latest}>聊天</button><button type="button" disabled>娱乐</button><button type="button" disabled>应用</button>
      <button type="button" aria-expanded={panel==='more'} data-chat-toggle onClick={()=>toggle('more')}>工具</button>
    </nav>
    <div className="series-chat__qq-toolbar" aria-label="QQ聊天工具">
      <button type="button" disabled><QqArt name="toolbar-sms" size={24}/>短信</button>
      <button type="button" aria-label="视频聊天" title="视频" disabled={!props.onVideo} onClick={props.onVideo}><QqArt name="toolbar-video" size={24}/>视频<QqArt name="arrow-down" size={7}/></button>
      <button type="button" disabled><QqArt name="toolbar-voice" size={24}/>语音<QqArt name="arrow-down" size={7}/></button>
      <button type="button" aria-label="发送文件" disabled={!online || !props.onFile || readOnly} onClick={props.onFile}><QqArt name="toolbar-file" size={24}/>传文件<QqArt name="arrow-down" size={7}/></button>
      <button type="button" disabled><QqArt name="toolbar-invite" size={24}/>邀请</button>
      {props.onRemote && <button type="button" onClick={props.onRemote} disabled={!online}><Glyph name="remote"/>远程协助</button>}
      {props.tools}
    </div>
    {contactsBar}
  </div> : <header className="series-chat__header">
    <div className="series-chat__header-person">{qq && <Avatar name={name} qq/>}
      <div><h2>{typing && !qq ? '对方正在输入…' : name}</h2>{qq && <p>{typing ? '对方正在输入…' : props.subtitle ?? contact.subtitle}</p>}</div>
    </div>
    <div className="series-chat__tools" aria-label="聊天操作">
      {qq && <>
        <button type="button" title="视频聊天" aria-label="视频聊天" disabled={!props.onVideo} onClick={props.onVideo}><QqArt name="toolbar-video" size={22}/></button>
        <button type="button" title="语音" aria-label="语音" disabled><QqArt name="toolbar-voice" size={22}/></button>
        <button type="button" aria-label="发送文件" title="传文件" disabled={!online || !props.onFile || readOnly} onClick={props.onFile}><QqArt name="toolbar-file" size={22}/></button>
      </>}
      {props.onRemote && <button type="button" aria-label="远程协助" title="远程协助" onClick={props.onRemote} disabled={!online}><Glyph name="remote"/></button>}
      {props.tools}
      <button type="button" className="series-chat__more" aria-label="更多聊天操作" title="更多" aria-expanded={panel==='more'} data-chat-toggle onClick={()=>toggle('more')}><Glyph name="more"/></button>
    </div>
  </header>;

  const transcriptBody = <div className="series-chat__body">
    {records && <aside className="series-chat__records-bar"><strong>{folderNames[browse]}</strong>
      <input type="search" value={query} placeholder="搜索聊天记录" aria-label="搜索聊天记录" onChange={e=>setQuery(e.target.value)}/>
      <span>{visible.length} 条</span><button type="button" aria-label="关闭聊天记录" onClick={latest}><Glyph name="close"/></button>
    </aside>}
    <div className="series-chat__transcript" ref={transcript} role="log" aria-label={records?'聊天记录':'聊天消息'} aria-live="polite" aria-relevant="additions text" onLoadCapture={e=>{
      if (follow.current && !records) e.currentTarget.scrollTop=e.currentTarget.scrollHeight;
    }} onScroll={e=>{
      const el=e.currentTarget; follow.current = el.scrollHeight-el.scrollTop-el.clientHeight <= 3; setScrolled(!follow.current);
    }}>
      {visible.map((message,i) => {
        const prev = visible[i-1];
        const day = dayLabel(message.at || state.at);
        const newDay = !prev || day !== dayLabel(prev.at || state.at);
        const time = timeLabel(message.at, classic);
        const showStamp = newDay || !prev?.at || Date.parse(message.at)-Date.parse(prev.at) >= 5*60000;
        const mine = isMine(message);
        const extra = props.messageExtra?.(message);
        const photo = message.photo;
        return <div className="series-chat__line" key={message.id} data-message-id={message.id} data-at={message.at || undefined}>
          {classic ? <>
            {newDay && (day !== dayLabel(state.at) || records) && day && <div className="series-chat__day">{day}</div>}
            {prev && isArchive(prev) && !isArchive(message) && <div className="series-chat__day">以上是历史消息</div>}
          </> : showStamp && time && <div className="series-chat__day">{day !== dayLabel(state.at) ? day + '　' : ''}{time}</div>}
          <article className={`series-chat__message ${mine?'is-mine':'is-theirs'}`} data-actor={message.actor ?? 'system'} tabIndex={0}
            onContextMenu={e=>{ e.preventDefault(); messageMenu(message,e.clientX,e.clientY); }}
            onKeyDown={e=>{ if (e.key==='ContextMenu' || (e.shiftKey && e.key==='F10')) { e.preventDefault(); const box=e.currentTarget.getBoundingClientRect(); messageMenu(message,box.left+box.width/2,box.top); } }}>
            {!classic && <Avatar name={mine?'陈默':message.from} qq={qq}/>}
            <div className="series-chat__message-main">
              {(classic || (group && !mine)) && <div className="series-chat__message-meta"><strong>{message.from}</strong>{classic && <time dateTime={message.at}>{time}</time>}</div>}
              {message.text && <div className="series-chat__bubble" title={message.at}><MessageText text={message.text}/></div>}
              {extra ?? (photo && <button type="button" className="series-chat__photo" aria-label={`打开${photoNames[photo]}`} disabled={!props.onPhoto} onClick={()=>props.onPhoto?.(photo)}>
                <img src={`/assets/series/photos/${photo}.jpg`} alt={photoNames[photo]}/>
              </button>)}
            </div>
          </article>
        </div>;
      })}
      {!visible.length && records && <div className="series-chat__empty">没有找到{folderNames[browse]}</div>}
    </div>
    {!records && scrolled && <button className="series-chat__latest" type="button" onClick={latest}>{current?.unread ? `${current.unread} 条新消息` : '返回最新消息'} <Glyph name="down"/></button>}
    {menu && <div className="series-chat__popup series-chat__context" role="menu" data-chat-popup style={{left:menu.x,top:menu.y}}>
      <button type="button" role="menuitem" disabled={readOnly || !menu.message.text} onClick={()=>insert(`> ${menu.message.from}：${menu.message.text.replaceAll('\n',' ')}\n`)}>引用到输入框</button>
      {!qq && <button type="button" role="menuitem" onClick={()=>{
        const id=menu.message.id; ctx.act({set:{[savedKey]:saved.includes(id)?saved.filter(key=>key!==id):[...saved,id]}}); setMenu(undefined);
      }}>{saved.includes(menu.message.id)?'取消收藏':'收藏'}</button>}
      <button type="button" role="menuitem" onClick={()=>setMenu(undefined)}>关闭菜单</button>
    </div>}
    {panel==='more' && <div className="series-chat__popup series-chat__popup--more" role="menu" data-chat-popup>
      <button type="button" role="menuitem" onClick={()=>switchView('records')}>查看聊天记录</button>
      <button type="button" role="menuitem" onClick={()=>switchView('files')}>聊天文件</button>
      {qq && <button type="button" role="menuitem" onClick={()=>setPanel('font')}>字体设置</button>}
      <button type="button" role="menuitem" onClick={()=>setPanel('send')}>发送按键</button>
    </div>}
  </div>;

  const formId = `chat-send-${app}-${thread}`;
  const sendBar = <footer className="series-chat__sendbar">
    <span className="series-chat__notice" role="status">{notice || (!online ? state.online?'对方已离线':'网络已断开' : '')}</span>
    {qq && <button type="button" className="series-chat__close" onClick={()=>ctx.close(app)}>关闭(C)</button>}
    <button type="submit" form={formId} aria-label="发送" title={ctrlSend?'Ctrl+Enter 发送':'Enter 发送'} className="series-chat__send" disabled={!online || !draft.trim() || readOnly}>{qq?'发送(S)':'发送'}</button>
    {(qq || variant==='wechat4') && <button type="button" data-chat-toggle className="series-chat__key-menu" aria-label="发送按键" title="发送按键" onClick={()=>toggle('send')}>{xp?<QqArt name="arrow-down" size={7}/>:<Glyph name="down"/>}</button>}
  </footer>;
  const composer = <form id={formId} className="series-chat__composer" onSubmit={e=>{e.preventDefault(); send();}}>
    {panel==='phrases' && <div className="series-chat__phrases series-chat__popup" role="menu" aria-label="常用语" data-chat-popup>
      {menuItems.map((text,i) => <button key={`${i}-${text}`} type="button" role="menuitem" onClick={()=>insert(text)}>{text}</button>)}
    </div>}
    {panel==='paste' && <div className="series-chat__paste-menu series-chat__popup" role="menu" aria-label="编辑菜单" data-chat-popup>
      <button type="button" role="menuitem" disabled={!props.onPaste || readOnly} onClick={paste}>粘贴</button>
      <button type="button" role="menuitem" disabled={!draft} onClick={()=>{setPanel(null); input.current?.select();}}>全选</button>
    </div>}
    {panel==='faces' && <div className="series-chat__popup series-chat__faces" role="menu" aria-label="选择表情" data-chat-popup>
      {Object.entries(faces).map(([label,icon])=><button key={icon} type="button" role="menuitem" aria-label={label} title={label} onClick={()=>insert(`[${label}]`)}><QqArt name={`face-${icon}`} size={22}/></button>)}
    </div>}
    {panel==='font' && <div className="series-chat__popup series-chat__font" data-chat-popup>
      <label>字号 <select aria-label="字号" value={font.size} onChange={e=>setFont({...font,size:Number(e.target.value)})}>{[12,14,16,18].map(size=><option key={size}>{size}</option>)}</select></label>
      <label>颜色 <select aria-label="颜色" value={font.color} onChange={e=>setFont({...font,color:e.target.value})}><option value="#111111">黑色</option><option value="#0066aa">蓝色</option><option value="#007733">绿色</option><option value="#bb2233">红色</option></select></label>
      <label><input type="checkbox" checked={font.bold} onChange={e=>setFont({...font,bold:e.target.checked})}/>加粗</label>
      <button type="button" onClick={()=>{setPanel(null);input.current?.focus();}}>确定</button>
    </div>}
    {panel==='send' && <div className="series-chat__popup series-chat__send-keys" role="menu" data-chat-popup>
      {['按 Enter 发送消息','按 Ctrl+Enter 发送消息'].map((label,i)=><button type="button" key={label} role="menuitemradio" aria-checked={ctrlSend===!!i} onClick={()=>{setCtrlSend(!!i);setPanel(null);input.current?.focus();}}>{label}</button>)}
    </div>}
    <div className="series-chat__format" aria-label="编辑工具">
      {qq && <button type="button" aria-label="字体" title="字体" data-chat-toggle onClick={()=>toggle('font')}><QqArt name="format-font"/></button>}
      <button type="button" aria-label="表情" title="表情" data-chat-toggle disabled={readOnly} onClick={()=>toggle('faces')}>{qq?<QqArt name="format-face"/>:<Glyph name="smile"/>}</button>
      {xp && <><button type="button" title="音乐" disabled><QqArt name="format-music"/></button><button type="button" title="窗口抖动" disabled><QqArt name="format-shake"/></button></>}
      {(qq || props.onChoosePhoto) && <button type="button" aria-label="图片" title="图片" disabled={!props.onChoosePhoto || !online || readOnly} onClick={props.onChoosePhoto}>{qq?<QqArt name="format-picture"/>:<Glyph name="picture"/>}</button>}
      {!qq && <button type="button" aria-label="文件" title="发送文件" disabled={!props.onFile || !online || readOnly} onClick={props.onFile}><Glyph name="folder"/></button>}
      {!!menuItems.length && <button type="button" aria-label="常用语" title="常用语" data-chat-toggle disabled={readOnly} aria-expanded={panel==='phrases'} onClick={()=>toggle('phrases')}>{qq?<span>常用语</span>:<Glyph name="phrases"/>}{qq && <QqArt name="arrow-down" size={7}/>}</button>}
      <button type="button" className="series-chat__records-toggle" aria-label="聊天记录" title="聊天记录" aria-pressed={records} onClick={()=>records ? latest() : switchView('records')}>{qq?'消息记录(H)':<Glyph name="records"/>}</button>
      {!qq && props.onVideo && <button type="button" className="series-chat__call" aria-label="视频聊天" title="视频聊天" disabled={!online} onClick={props.onVideo}><Glyph name="video"/></button>}
      {props.children}
    </div>
    {canPreview && preview.length>0 && <div className="series-chat__suggestions" key={`suggestions-${thread}`} {...previewProps}><span>插入</span>
      {preview.map((text,i)=><button key={`${i}-${text}`} type="button" title={text} onClick={()=>insert(text)}>{text}</button>)}
    </div>}
    <textarea key={thread} ref={input} id={`composer-${thread}`} className="series-chat__input" aria-label="聊天输入区" spellCheck={false}
      style={qq ? {fontSize:font.size,color:font.color,fontWeight:font.bold?'bold':'normal'} : undefined}
      disabled={readOnly} placeholder={props.placeholder ?? (online?'':'网络已断开，无法发送消息')} value={draft} onChange={e=>edit(e.target.value)}
      onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;}} onKeyDown={onKey}
      onPaste={e=>{e.preventDefault();paste();}} onContextMenu={e=>{e.preventDefault();setPanel('paste');setMenu(undefined);}}/>
    {!xp && sendBar}
  </form>;

  return <section ref={root} className={`series-chat series-chat--${variant}${qq?' is-qq':' is-wechat'}${classic?' is-classic':''}`}
    data-era={ctx.era} data-thread={thread} aria-label={`${qq?'QQ':'微信'}：${name}`} onKeyDown={escape}>
    {!qq && <nav className="series-chat__wechat-rail" aria-label="微信导航">
      <Avatar name="陈默"/>{navButton('chat','聊天','chat')}{navButton('contacts','通讯录','contacts')}
      {navButton('saved','收藏','collection')}{navButton('files','聊天文件','files')}
      <button type="button" className="series-chat__settings" title="设置" aria-label="设置" data-chat-toggle onClick={()=>{if(previewing)switchView('chat');toggle('send');}}><Glyph name="settings"/></button>
    </nav>}
    {!xp && contactsBar}
    {previewing ? <div className="series-chat__profile-card">
      <div><Avatar name={profile.name}/><h2>{profile.name}</h2><p>{profile.subtitle}</p></div>
      <button type="button" onClick={()=>choose(profile)}>发消息</button>
    </div> : <div className="series-chat__conversation">
      {header}
      <div className="series-chat__workspace">
        <div className="series-chat__main">{transcriptBody}{props.footer}{composer}</div>
        {xp && <QqSide name={name} group={group} members={members} choose={member=>{
          const friend = contacts.find(c => c.name === member);
          if (friend) choose(friend); else { switchView('records'); setQuery(member); }
        }}/>}
      </div>
      {xp && sendBar}
    </div>}
  </section>;
}
