import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { OoPenguin } from '../components/OoPenguin';
import { cast, friendName } from '../locales/cast';
import { XpIcon } from '../components/XpIcons';
import { QqArrow, QqCheck, QqImage } from '../components/QqAssets';
import { getOoConversation, getOoGroupMembers, type OoGroupMember, isOoContactOnline, LOCAL_ACCOUNT, type OoAuthor, type OoConversationId, type OoPresence, type OoSnapshot } from '../engine/computerTypes';
import '../themes/xp/oo-client.css';

const selfPortrait = new URL('assets/themes/xp/user-chenmo.png', document.baseURI).toString();
const presenceLabels: Record<OoPresence, string> = { online: '在线', away: '离开', busy: '忙碌', invisible: '隐身' };

/** Story portrait for Chen Mo; other contacts use QQ2008's original default account icon. */
export function OoAvatar({ person, size = 40, offline = false, className = '' }: { person: 'chenmo' | OoAuthor; size?: number; offline?: boolean; className?: string }) {
  return <span className={`oo-client-avatar ${offline ? 'offline' : ''} ${className}`} style={{ width: size, height: size }}>
    {person === 'chenmo' || person === 'self' ? <img src={selfPortrait} alt="" draggable={false} /> : <QqImage name="avatar-default-male" />}
  </span>;
}

export function OoStatus({ presence, offline = false }: { presence: OoPresence; offline?: boolean }) {
  return <QqImage name={`status-${offline ? 'offline' : presence}`} className={`oo-presence-dot ${offline ? 'offline' : presence}`} width={16} height={16} aria-hidden="true" />;
}

export function OoPopup({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <div className={`oo-client-popup ${className}`} role="menu" aria-label={label} data-oo-popup>{children}</div>;
}

export function OoPresenceItems({ value, onChange }: { value: OoPresence; onChange: (value: OoPresence) => void }) {
  return <>{(Object.keys(presenceLabels) as OoPresence[]).map(presence => <button role="menuitemradio" aria-checked={value === presence} type="button" key={presence} onClick={() => onChange(presence)}><OoStatus presence={presence} /><span>{presenceLabels[presence]}</span><QqCheck checked={value === presence} /></button>)}</>;
}

export function OoShow({ name }: { name: string }) {
  return <section className="oo-client-show"><header><QqArrow />{name}</header><div className="oo-client-show-stage"><QqImage name="qq-show-male" alt="点此免费拥有QQ秀" /></div></section>;
}

export function useOoPopupDismiss(open: boolean, root: RefObject<HTMLElement | null>, dismiss: () => void) {
  const dismissRef = useRef(dismiss);
  dismissRef.current = dismiss;
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !root.current?.contains(target) || !target.closest('[data-oo-popup], [data-oo-trigger]')) dismissRef.current();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, root]);
}

function dismissOnEscape(event: KeyboardEvent, close: () => void) {
  if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
  event.preventDefault(); event.stopPropagation(); close();
}

type LoginSettings = Partial<Pick<OoSnapshot, 'account' | 'rememberPassword' | 'autoLogin' | 'presence' | 'soundEnabled'>>;
interface LoginProps {
  state: OoSnapshot;
  connected: boolean;
  onLogin: (password: string | null) => void;
  onCancel: () => void;
  onSettings: (patch: LoginSettings) => void;
  onOpenCredentials: () => void;
  onOpenBroadband?: () => void;
}

export function OoLogin({ state, connected, onLogin, onCancel, onSettings, onOpenCredentials, onOpenBroadband }: LoginProps) {
  const root = useRef<HTMLDivElement>(null), passwordInput = useRef<HTMLInputElement>(null), errorDialog = useRef<HTMLDivElement>(null);
  const [password, setPassword] = useState('');
  const [passwordEdited, setPasswordEdited] = useState(false);
  const [popup, setPopup] = useState<'account' | 'presence' | 'settings' | null>(null);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const signingIn = state.phase === 'signing-in';
  const savedPassword = state.passwordSaved && !passwordEdited;
  const showError = !!state.error && state.error !== dismissedError;
  useOoPopupDismiss(popup !== null, root, () => setPopup(null));
  useLayoutEffect(() => {
    if (showError) errorDialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    else if (dismissedError) passwordInput.current?.focus();
  }, [showError, dismissedError]);
  const dismissError = () => { setDismissedError(state.error); };
  const login = () => { setPopup(null); setDismissedError(null); onLogin(savedPassword ? null : password); };

  if (signingIn) return <div ref={root} className="oo-client oo-login-progress" aria-label="QQ正在登录">
    <QqImage name="progress-logo" className="oo-progress-logo" alt="QQ www.qq.com" width={114} height={57} />
    <progress aria-label="登录进度" max={3} value={Math.max(0, Math.min(3, state.loginStep))} />
    <p role="status">{['正在连接服务器…', '正在验证身份…', '正在获取好友列表…', '正在登录…'][Math.min(3, Math.max(0, state.loginStep))]}</p>
    <button className="xp-button oo-progress-cancel" type="button" onClick={onCancel}>取消登录</button>
    <div className="oo-progress-tagline">2008 · 你的网络主场</div>
  </div>;

  return <div ref={root} className="oo-client oo-client-login" onKeyDown={event => { if (popup) dismissOnEscape(event, () => setPopup(null)); }} onClick={event => event.stopPropagation()}>
    <QqImage name="login-banner" className="oo-login-banner" alt="QQ2008 群聚精彩 共享盛事" />
    <form inert={showError} onSubmit={event => { event.preventDefault(); login(); }}>
      <div className="oo-login-fields">
        <label className="oo-login-label" htmlFor="oo-account">QQ帐号</label>
        <div className="oo-account-combo"><input id="oo-account" aria-label="QQ帐号" inputMode="numeric" autoComplete="off" value={state.account} maxLength={12} onChange={event => onSettings({ account: event.target.value.replace(/[^0-9]/g, '') })} /><button type="button" aria-label="选择QQ帐号" aria-expanded={popup === 'account'} data-oo-trigger onClick={() => setPopup(popup === 'account' ? null : 'account')}><QqArrow /></button>
          {popup === 'account' && <div className="oo-account-options" role="listbox" aria-label="保存的QQ帐号" data-oo-popup><button type="button" role="option" aria-selected={state.account === LOCAL_ACCOUNT.ooNumber} onClick={() => { onSettings({ account: LOCAL_ACCOUNT.ooNumber }); setPopup(null); passwordInput.current?.focus(); }}><OoAvatar person="chenmo" size={30} /><span>陈默<small>{LOCAL_ACCOUNT.ooNumber}</small></span></button></div>}
        </div>
        <button className="oo-client-link" type="button" disabled title="帐号注册服务不可用">申请帐号</button>
        <label className="oo-login-label" htmlFor="oo-password">QQ密码</label>
        <div className="oo-password-combo"><input ref={passwordInput} id="oo-password" aria-label="QQ密码" type="password" autoComplete="off" value={savedPassword ? '••••••••' : password} maxLength={40} onFocus={event => { if (savedPassword) event.currentTarget.select(); }} onKeyDown={event => { if (savedPassword && (event.key === 'Backspace' || event.key === 'Delete')) { event.preventDefault(); setPasswordEdited(true); setPassword(''); } }} onChange={event => { setPasswordEdited(true); setPassword(event.target.value); }} /><QqImage name="password-keyboard" width={16} height={16} aria-hidden="true" /></div>
        <button className="oo-client-link" type="button" title="打开桌面上的上网账号.txt" onClick={onOpenCredentials}>账号备忘</button>
        <span className="oo-login-label">状态:</span><div className="oo-login-presence"><button className="oo-presence-select" type="button" aria-label="登录状态" aria-expanded={popup === 'presence'} data-oo-trigger onClick={() => setPopup(popup === 'presence' ? null : 'presence')}><OoStatus presence={state.presence} />{presenceLabels[state.presence]}<QqArrow /></button>{popup === 'presence' && <OoPopup label="登录状态" className="oo-login-presence-menu"><OoPresenceItems value={state.presence} onChange={presence => { onSettings({ presence }); setPopup(null); }} /></OoPopup>}</div><span />
      </div>
      <div className="oo-login-options"><label><input type="checkbox" checked={state.rememberPassword} onChange={event => onSettings({ rememberPassword: event.target.checked, ...(!event.target.checked ? { autoLogin: false } : {}) })} />记住密码</label><label><input type="checkbox" checked={state.autoLogin} onChange={event => onSettings({ autoLogin: event.target.checked, ...(event.target.checked ? { rememberPassword: true } : {}) })} />自动登录</label></div>
      {!connected && <p className="oo-login-network"><XpIcon name="network-disconnect" size={16} />网络连接未建立
        {onOpenBroadband && <button className="oo-client-link" type="button" onClick={() => { setPopup(null); onOpenBroadband(); }}>连接宽带</button>}
      </p>}
      <div className="oo-login-bottom"><button className="xp-button oo-small-button" type="button" disabled title="木马检查不可用">查询木马</button><div className="oo-login-settings"><button className="xp-button oo-small-button" type="button" aria-expanded={popup === 'settings'} data-oo-trigger onClick={() => setPopup(popup === 'settings' ? null : 'settings')}>设置 <QqArrow /></button>{popup === 'settings' && <OoPopup label="登录设置" className="oo-login-settings-menu"><button type="button" role="menuitemcheckbox" aria-checked={state.soundEnabled} onClick={() => onSettings({ soundEnabled: !state.soundEnabled })}>消息提示音<QqCheck checked={state.soundEnabled} /></button><button type="button" role="menuitem" onClick={() => { setPopup(null); onOpenCredentials(); }}>帐号资料</button></OoPopup>}</div><button className="xp-button oo-login-submit" type="submit">登录(L)</button></div>
    </form>
    {showError && <div className="oo-native-notice-shade" onKeyDown={event => {
      dismissOnEscape(event, dismissError);
      if (event.key === 'Tab') { event.preventDefault(); errorDialog.current?.querySelector<HTMLButtonElement>('button')?.focus(); }
    }}><div ref={errorDialog} className="oo-native-notice" role="alertdialog" aria-modal="true" aria-label="QQ登录提示"><header><OoPenguin size={16} />QQ登录提示</header><div><XpIcon name="dialog-warning" size={32} /><p>{state.error}</p></div><footer><button className="xp-button" type="button" autoFocus onClick={dismissError}>确定</button></footer></div></div>}
  </div>;
}

type MainSettings = Partial<Pick<OoSnapshot, 'soundEnabled' | 'rememberPassword' | 'autoLogin'>>;
interface PanelProps {
  state: OoSnapshot;
  groupMembers: readonly OoGroupMember[];
  onOpenChat: (conversationId?: OoConversationId) => void;
  onSignOut: () => void;
  onExit: () => void;
  onPresenceChange: (presence: OoPresence) => void;
  onSettings: (patch: MainSettings) => void;
  onOpenCredentials: () => void;
}

export function OoMainPanel({ state, groupMembers, onOpenChat, onSignOut, onExit, onPresenceChange, onSettings, onOpenCredentials }: PanelProps) {
  const root = useRef<HTMLDivElement>(null), search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(''), [collapsed, setCollapsed] = useState(false);
  const [selected, setSelected] = useState<OoConversationId | null>(null);
  const [tab, setTab] = useState<'friends' | 'groups' | 'recent'>('friends');
  const [popup, setPopup] = useState<'menu' | 'presence' | 'contact' | null>(null);
  const disconnected = state.phase !== 'online';
  const akaiOnline = isOoContactOnline(state, 'akai');
  const conversations: OoConversationId[] = ['akai', 'class-3'];
  const unreadConversations = conversations.filter(id => getOoConversation(state, id).unread > 0);
  const memberOnlineCount = getOoGroupMembers(state, groupMembers).filter(member => member.online).length;
  const conversationName = (id: OoConversationId) => id === 'class-3' ? '高三（3）班' : cast.akai;
  const matches = (id: OoConversationId) => !query.trim() || conversationName(id).includes(query.trim()) || (id === 'akai' && friendName.includes(query.trim()));
  const recentConversations = conversations.filter(id => getOoConversation(state, id).messages.length > 0 || getOoConversation(state, id).draft);
  useOoPopupDismiss(popup !== null, root, () => setPopup(null));
  function openConversation(id: OoConversationId) { setPopup(null); onOpenChat(id); }
  function conversationRow(id: OoConversationId) {
    const conversation = getOoConversation(state, id);
    const group = id === 'class-3';
    const name = conversationName(id);
    const status = group ? `${memberOnlineCount}/${groupMembers.length} 人在线` : akaiOnline ? '在线' : '离线';
    return <button key={id} type="button" data-oo-conversation={id}
      className={`oo-friend-row ${selected === id ? 'selected' : ''} ${group || akaiOnline ? 'online' : ''}`}
      title={group ? `${name}（${status}）` : `${name}（${friendName}）　${status}`} aria-label={`${name}，${status}${conversation.unread ? `，${conversation.unread}条未读消息` : ''}`}
      onClick={() => { setSelected(id); setPopup(null); }} onDoubleClick={() => openConversation(id)}
      onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); openConversation(id); } }}
      onContextMenu={event => { event.preventDefault(); event.stopPropagation(); setSelected(id); setPopup('contact'); }}>
      {group ? <span className={`oo-roster-group-icon ${conversation.unread ? 'oo-avatar-unread' : ''}`}><QqImage name="toolbar-invite" width={24} height={24} /></span>
        : <OoAvatar person="akai" size={32} offline={!akaiOnline} className={conversation.unread ? 'oo-avatar-unread' : ''} />}
      <span><b>{name}</b><small>{status}</small></span>
      {conversation.unread > 0 && <span className="oo-unread-count">{conversation.unread}</span>}
    </button>;
  }
  const visibleConversations = (tab === 'groups' ? ['class-3'] as const : tab === 'recent' ? recentConversations : ['akai'] as const).filter(matches);
  return <div ref={root} className="oo-client oo-main-panel" onClick={event => event.stopPropagation()} onKeyDown={event => { if (popup) dismissOnEscape(event, () => setPopup(null)); }}>
    <header className="oo-user-summary"><OoAvatar person="chenmo" size={44} /><div><button type="button" className="oo-user-status" aria-label="更改在线状态" aria-expanded={popup === 'presence'} data-oo-trigger onClick={() => setPopup(popup === 'presence' ? null : 'presence')}><OoStatus presence={state.presence} offline={disconnected} /><b>陈默</b><QqArrow /></button><span>[{disconnected ? '离线' : presenceLabels[state.presence]}]</span><small>{state.account}</small></div><QqImage name="weather-sun" className="oo-panel-sun" width={40} height={40} aria-hidden="true" />
      {popup === 'presence' && <OoPopup label="在线状态" className="oo-main-presence-menu"><OoPresenceItems value={state.presence} onChange={presence => { onPresenceChange(presence); setPopup(null); }} /><hr /><button type="button" role="menuitem" onClick={onSignOut}>注销</button></OoPopup>}
    </header>
    {disconnected && <div className="oo-disconnected-strip">网络连接已断开 <button type="button" onClick={onSignOut}>重新登录</button></div>}
    <div className="oo-main-search"><input ref={search} aria-label="搜索我的好友" value={query} onChange={event => { setQuery(event.target.value); setPopup(null); }} placeholder="搜索我的好友…" /><button type="button" aria-label={query ? '清空好友搜索' : '查找好友'} onClick={() => { setQuery(''); search.current?.focus(); }}><QqImage name="search" width={16} height={16} /></button></div>
    <div className="oo-roster-body"><nav className="oo-client-sidebar" aria-label="QQ应用"><button type="button" title="好友" aria-label="好友" className="selected" onClick={() => setTab('friends')}><QqImage name="sidebar-friends" width={24} height={24} /></button><button disabled type="button" aria-label="音乐" title="音乐服务不可用"><QqImage name="sidebar-music" width={24} height={24} /></button><button disabled type="button" aria-label="游戏" title="游戏服务不可用"><QqImage name="sidebar-games" width={24} height={24} /></button><button disabled type="button" aria-label="空间" title="空间服务不可用"><QqImage name="sidebar-qzone" width={24} height={24} /></button><button disabled type="button" aria-label="网络服务" title="网络服务不可用"><QqImage name="sidebar-browser" width={24} height={24} /></button></nav>
      <div className="oo-roster-content"><div className="oo-roster-title">{tab === 'groups' ? 'QQ群 / 社区' : tab === 'recent' ? '最近联系人' : 'QQ 好友'}</div><div className="oo-roster-scroll">
        <button type="button" className="oo-friend-group" aria-expanded={!collapsed || !!query} onClick={() => setCollapsed(value => !value)}><span className="oo-group-arrow"><QqArrow direction={collapsed && !query ? 'right' : 'down'} /></span>{tab === 'groups' ? '我的群' : tab === 'recent' ? '最近联系人' : '我的好友'} <span>{tab === 'friends' ? `(${Number(akaiOnline)}/1)` : `(${tab === 'groups' ? 1 : recentConversations.length})`}</span></button>
        {(!collapsed || !!query) && visibleConversations.map(conversationRow)}
        {(!collapsed || !!query) && !visibleConversations.length && <p className="oo-roster-empty">{query ? '没有找到联系人或群' : '没有最近联系记录'}</p>}
      </div><div className="oo-roster-tabs"><button type="button" aria-pressed={tab === 'friends'} onClick={() => { setTab('friends'); setCollapsed(false); }}>通讯录</button><button type="button" aria-pressed={tab === 'groups'} onClick={() => { setTab('groups'); setCollapsed(false); }}>QQ群/社区</button><button type="button" aria-pressed={tab === 'recent'} onClick={() => { setTab('recent'); setCollapsed(false); }}>最近联系人</button></div></div>
    </div>
    {unreadConversations.length > 0 && <div className="oo-roster-unread" aria-label="未读消息">{unreadConversations.map(id => <button key={id} type="button" data-oo-unread={id} onClick={() => openConversation(id)}><QqImage name="footer-mail" width={16} height={16} /><span>{conversationName(id)}</span><b>{getOoConversation(state, id).unread}</b></button>)}</div>}
    {popup === 'contact' && selected && <OoPopup label="好友菜单" className="oo-contact-menu"><button type="button" role="menuitem" onClick={() => openConversation(selected)}>发送消息</button><button type="button" role="menuitem" onClick={() => openConversation(selected)}>查看聊天记录</button></OoPopup>}
    <footer className="oo-main-footer"><button className="oo-main-menu-trigger" type="button" aria-expanded={popup === 'menu'} data-oo-trigger onClick={() => setPopup(popup === 'menu' ? null : 'menu')}><span className="oo-menu-label">菜单</span></button><span className="oo-footer-decor" aria-hidden="true"><QqImage name="footer-star" width={16} height={16} /><QqImage name="footer-mail" width={16} height={16} /><QqImage name="footer-pet" width={16} height={16} /><QqImage name="footer-browser" width={16} height={16} /></span><button className="oo-find-button" type="button" onClick={() => { setTab('friends'); setCollapsed(false); search.current?.focus(); }}><QqImage name="search" width={16} height={16} />查找</button>
      {popup === 'menu' && <OoPopup label="QQ菜单" className="oo-main-menu"><button type="button" role="menuitemcheckbox" aria-checked={state.soundEnabled} onClick={() => onSettings({ soundEnabled: !state.soundEnabled })}>消息提示音<QqCheck checked={state.soundEnabled} /></button><button type="button" role="menuitemcheckbox" aria-checked={state.rememberPassword} onClick={() => onSettings({ rememberPassword: !state.rememberPassword, ...(state.rememberPassword ? { autoLogin: false } : {}) })}>记住密码<QqCheck checked={state.rememberPassword} /></button><button type="button" role="menuitemcheckbox" aria-checked={state.autoLogin} onClick={() => onSettings({ autoLogin: !state.autoLogin, ...(!state.autoLogin ? { rememberPassword: true } : {}) })}>自动登录<QqCheck checked={state.autoLogin} /></button><hr /><button type="button" role="menuitem" onClick={() => { setPopup(null); onOpenCredentials(); }}>帐号资料</button><button type="button" role="menuitem" onClick={() => { setPopup(null); onSignOut(); }}>注销</button><button type="button" role="menuitem" onClick={() => { setPopup(null); onExit(); }}>退出QQ</button></OoPopup>}
    </footer>
    <div className="oo-main-status"><OoStatus presence={state.presence} offline={disconnected} />{disconnected ? '离线' : presenceLabels[state.presence]}{state.unread > 0 && <span>{state.unread} 条未读消息</span>}</div>
  </div>;
}
