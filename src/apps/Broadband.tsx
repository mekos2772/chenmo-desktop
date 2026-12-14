import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { NetworkCredentials, NetworkSnapshot } from '../engine/computerTypes';
import { XpIcon } from '../components/XpIcons';
import '../themes/xp/startup-network.css';

export interface BroadbandProps {
  network: NetworkSnapshot;
  view: 'credentials' | 'status' | 'properties';
  durationSeconds: number;
  onCredentialsChange: (patch: Partial<NetworkCredentials>) => void;
  onConnect: (password: string | null) => void;
  onCancel: () => void;
  onDisconnect: () => void;
  onClose: () => void;
  onProperties: () => void;
  onBack: () => void;
}

const artwork = new URL('assets/themes/xp/startup-original/', document.baseURI).toString();
const connectionText: Record<NetworkSnapshot['phase'], string> = {
  disconnected: '已断开', dialing: '正在连接。通过 WAN 微型端口 (PPPOE)…',
  authenticating: '正在核对用户名和密码。', registering: '正在网络上注册您的计算机。',
  connected: '已连接', error: '连接失败',
};

function NetworkArtwork({ file, size }: { file: string; size: 16 | 32 | 48 }) {
  return <img className="xp-icon" src={artwork + file + '.png'} width={size} height={size} alt="" draggable={false} />;
}

function elapsedTime(seconds: number): string {
  const value = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60].map(part => String(part).padStart(2, '0')).join(':');
}

/** Password input is local and ephemeral. Only an untouched saved password submits null. */
export function Broadband({ network, view, durationSeconds, onCredentialsChange, onConnect, onCancel, onDisconnect, onClose, onProperties, onBack }: BroadbandProps) {
  const [password, setPassword] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<'general' | 'details'>('general');
  const busy = ['dialing', 'authenticating', 'registering'].includes(network.phase);
  const connected = network.phase === 'connected';
  const savedSentinel = password === null && network.credentials.passwordSaved;
  const passwordValue = password ?? (savedSentinel ? '••••••••' : '');
  const clearSavedPassword = (event: KeyboardEvent<HTMLInputElement>) => {
    if (savedSentinel && (event.key === 'Backspace' || event.key === 'Delete')) { event.preventDefault(); setPassword(''); }
  };
  function connect() { onConnect(savedSentinel ? null : password ?? ''); }

  if (view === 'properties') return <ConnectionProperties credentials={network.credentials} onCredentialsChange={onCredentialsChange} onBack={onBack} />;

  if (view === 'status') return <div className="broadband-app broadband-status" aria-label="宽带连接 状态">
    <div className="broadband-tabs" role="tablist" aria-label="连接状态"><button role="tab" aria-selected={statusTab === 'general'} onClick={() => setStatusTab('general')}>常规</button><button role="tab" aria-selected={statusTab === 'details'} onClick={() => setStatusTab('details')}>详细信息</button></div>
    <div className="broadband-status-panel" role="tabpanel">
      {statusTab === 'general' ? <><fieldset><legend>连接</legend><div className="broadband-status-connection"><NetworkArtwork file={connected ? 'broadband-connected-32' : 'broadband-disconnected-32'} size={32} /><dl><dt>状态:</dt><dd role="status">{connectionText[network.phase]}</dd><dt>持续时间:</dt><dd>{elapsedTime(durationSeconds)}</dd><dt>速度:</dt><dd>{connected ? '100.0 Mbps' : '—'}</dd></dl></div></fieldset><fieldset><legend>活动</legend><div className="broadband-activity"><span /><span>已发送</span><NetworkArtwork file="activity-idle-32" size={32} /><span>已收到</span><span>字节:</span><span>0</span><span /><span>0</span><span>压缩:</span><span>0%</span><span /><span>0%</span><span>错误:</span><span>0</span><span /><span>0</span></div></fieldset></> : <><fieldset><legend>详细信息</legend><dl><dt>设备名称:</dt><dd>WAN 微型端口 (PPPOE)</dd><dt>设备类型:</dt><dd>PPPoE</dd><dt>服务器类型:</dt><dd>PPP</dd><dt>状态:</dt><dd>{connectionText[network.phase]}</dd></dl></fieldset><p className="broadband-property-note">有关此连接的详细设置，请单击“属性”。</p></>}
    </div><footer className="broadband-status-actions"><button className="xp-button" onClick={onProperties}>属性(P)</button><span />{connected ? <button className="xp-button" onClick={onDisconnect}>断开(D)</button> : <button className="xp-button" onClick={onBack}>连接(C)</button>}<button className="xp-button broadband-default" onClick={onClose}>关闭</button></footer>
  </div>;

  if (busy) return <div className="broadband-app broadband-progress-app" aria-label="正在连接 宽带连接"><div className="broadband-progress-copy"><NetworkArtwork file="broadband-progress-48" size={48} /><p role="status" aria-live="polite">{connectionText[network.phase]}</p></div><footer className="broadband-actions"><button className="xp-button" onClick={onCancel}>取消</button></footer></div>;

  return <form className="broadband-app broadband-credentials" aria-label="连接 宽带连接" onSubmit={event => { event.preventDefault(); connect(); }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); } }}>
    <img className="broadband-banner" src={artwork + 'broadband-banner.png'} width={319} height={137} alt="" draggable={false} />
    {network.phase === 'error' && <div className="broadband-error" role="alert"><XpIcon name="dialog-warning" size={32} /><div><strong>无法连接 宽带连接</strong><p>{network.error ?? '错误 691: 由于域上的用户名和/或密码无效而拒绝访问。'}</p></div></div>}
    <div className="broadband-fields"><label>用户名(U):<input aria-label="用户名" autoComplete="off" spellCheck={false} value={network.credentials.username} onChange={event => onCredentialsChange({ username: event.target.value })} maxLength={100} /></label><label>密码(P):<input aria-label="密码" type="password" autoComplete="new-password" value={passwordValue} onFocus={event => { if (savedSentinel) event.currentTarget.select(); }} onKeyDown={clearSavedPassword} onChange={event => setPassword(event.target.value)} maxLength={100} /></label></div>
    <fieldset className="broadband-remember"><label><input type="checkbox" checked={network.credentials.saveCredentials} onChange={event => onCredentialsChange({ saveCredentials: event.target.checked })} />为下面用户保存用户名和密码(S):</label><label><input type="radio" name="broadband-scope" checked={network.credentials.scope === 'current-user'} onChange={() => onCredentialsChange({ scope: 'current-user' })} />只是我(N)</label><label><input type="radio" name="broadband-scope" checked={network.credentials.scope === 'all-users'} onChange={() => onCredentialsChange({ scope: 'all-users' })} />任何使用此计算机的人(A)</label></fieldset>
    <footer className="broadband-actions"><button className="xp-button broadband-default" type="submit">{network.phase === 'error' ? '重拨(R)' : '连接(C)'}</button><button className="xp-button" type="button" onClick={onCancel}>取消</button><button className="xp-button" type="button" onClick={onProperties}>属性(O)</button><button className="xp-button" type="button" disabled>帮助(H)</button></footer>
  </form>;
}

export interface NetworkConnectionsProps {
  network: NetworkSnapshot;
  onOpenConnection: () => void;
  onProperties: () => void;
}

export function NetworkConnections({ network, onOpenConnection, onProperties }: NetworkConnectionsProps) {
  const [selected, setSelected] = useState(false);
  const [fileMenu, setFileMenu] = useState(false);
  const [context, setContext] = useState(false);
  const connected = network.phase === 'connected';
  const stateText = connectionText[network.phase];
  const open = () => { setFileMenu(false); setContext(false); onOpenConnection(); };
  const properties = () => { setFileMenu(false); setContext(false); onProperties(); };
  return <div className="network-connections-app" onClick={() => { setFileMenu(false); setContext(false); }} onKeyDown={event => { if (event.key === 'Escape' && (fileMenu || context)) { event.preventDefault(); event.stopPropagation(); setFileMenu(false); setContext(false); } if (event.altKey && event.key === 'Enter' && selected) { event.preventDefault(); properties(); } }}>
    <div className="app-menu-bar explorer-menubar" onClick={event => event.stopPropagation()}><button aria-haspopup="menu" aria-expanded={fileMenu} onClick={() => { setFileMenu(!fileMenu); setContext(false); }}>文件(F)</button><button disabled>编辑(E)</button><button disabled>查看(V)</button><button disabled>收藏(A)</button><button disabled>高级(A)</button><button disabled>帮助(H)</button><span className="xp-throbber" aria-hidden="true"><XpIcon name="xp-flag" size={16} /></span>{fileMenu && <div className="app-menu-dropdown" role="menu"><button role="menuitem" onClick={open}>{connected ? '状态(S)' : '连接(O)'}</button><hr /><button role="menuitem" onClick={properties}>属性(R)</button></div>}</div>
    <div className="explorer-toolbar network-connections-toolbar"><button className="xp-tool-btn" onClick={open}><NetworkArtwork file={connected ? 'broadband-connected-16' : 'broadband-disconnected-16'} size={16} /><span>{connected ? '查看此连接的状态' : '连接宽带连接'}</span></button><span className="explorer-tool-separator" /><button className="xp-tool-btn" onClick={properties}><NetworkArtwork file="network-properties-16" size={16} /><span>更改此连接的设置</span></button></div>
    <div className="explorer-addressbar"><span className="address-label">地址(D)</span><div className="address-box"><NetworkArtwork file="network-folder-16" size={16} /><span>网络连接</span><span className="address-dropdown" aria-hidden="true" /></div></div>
    <div className="explorer-body"><aside className="xp-taskpane" aria-label="网络任务"><section className="xp-taskcard"><header>网络任务</header><div><button onClick={open}><NetworkArtwork file={connected ? 'broadband-connected-16' : 'broadband-disconnected-16'} size={16} />{connected ? '查看此连接的状态' : '连接到 Internet'}</button><button onClick={properties}><NetworkArtwork file="network-properties-16" size={16} />更改此连接的设置</button></div></section><section className="xp-taskcard"><header>详细信息</header><div><strong>宽带连接</strong><small>WAN 微型端口 (PPPOE)</small><small>{stateText}</small></div></section></aside><div className="network-connections-list"><div className="drive-section-title">宽带</div><button className={'network-connection-entry' + (selected ? ' selected' : '')} onClick={event => { event.stopPropagation(); setSelected(true); setFileMenu(false); setContext(false); }} onDoubleClick={open} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); open(); } }} onContextMenu={event => { event.preventDefault(); event.stopPropagation(); setSelected(true); setContext(true); setFileMenu(false); }}><NetworkArtwork file={connected ? 'broadband-connected-32' : 'broadband-disconnected-32'} size={32} /><span><strong>宽带连接</strong><small>{stateText}</small><small>WAN 微型端口 (PPPOE)</small></span></button>{context && <div className="context-menu network-connection-menu" role="menu" aria-label="宽带连接" onClick={event => event.stopPropagation()}><button role="menuitem" onClick={open}>{connected ? '状态(S)' : '连接(O)'}</button><hr /><button role="menuitem" onClick={properties}>属性(R)</button></div>}</div></div>
    <footer className="mycomputer-status"><span>1 个对象</span><span><NetworkArtwork file="network-folder-16" size={16} />网络连接</span></footer>
  </div>;
}

function ConnectionProperties({ credentials, onCredentialsChange, onBack }: { credentials: NetworkCredentials; onCredentialsChange: BroadbandProps['onCredentialsChange']; onBack: () => void }) {
  const [draft, setDraft] = useState(() => ({ ...credentials }));
  const [propertiesTab, setPropertiesTab] = useState<'general' | 'options' | 'security' | 'network' | 'advanced'>('general');
  return <div className="broadband-app broadband-properties" aria-label="宽带连接 属性">
    <div className="broadband-tabs" role="tablist" aria-label="连接属性">{([['general', '常规'], ['options', '选项'], ['security', '安全'], ['network', '网络'], ['advanced', '高级']] as const).map(([tab, label]) => <button key={tab} role="tab" aria-selected={propertiesTab === tab} onClick={() => setPropertiesTab(tab)}>{label}</button>)}</div>
    <div className="broadband-property-panel" role="tabpanel">
      {propertiesTab === 'general' && <><p>连接时使用:</p><div className="broadband-device"><span>WAN 微型端口 (PPPOE)</span></div><fieldset><legend>服务名称</legend><label>服务名称(S):<input aria-label="服务名称" value="" readOnly /></label></fieldset><p className="broadband-property-note">使用宽带连接连接到 Internet。</p></>}
      {propertiesTab === 'options' && <><fieldset><legend>拨号选项</legend><label><input type="checkbox" checked readOnly />连接时显示进度(D)</label><label><input type="checkbox" checked readOnly />提示名称、密码和证书等(P)</label></fieldset><fieldset><legend>保存凭据</legend><label><input type="checkbox" checked={draft.saveCredentials} onChange={event => setDraft(value => ({ ...value, saveCredentials: event.target.checked }))} />为下面用户保存用户名和密码(S)</label><label><input type="radio" name="broadband-property-scope" checked={draft.scope === 'current-user'} onChange={() => setDraft(value => ({ ...value, scope: 'current-user' }))} />只是我(N)</label><label><input type="radio" name="broadband-property-scope" checked={draft.scope === 'all-users'} onChange={() => setDraft(value => ({ ...value, scope: 'all-users' }))} />任何使用此计算机的人(A)</label></fieldset></>}
      {propertiesTab === 'security' && <><fieldset><legend>安全选项</legend><label><input type="radio" checked readOnly />典型设置（推荐的设置）</label><p>验证身份为: 允许没有安全措施的密码</p></fieldset><p>此连接使用 Internet 服务提供商分配的用户名和密码。</p></>}
      {propertiesTab === 'network' && <><p>此连接使用下列项目(O):</p><div className="broadband-protocols"><label><input type="checkbox" checked readOnly />Internet 协议 (TCP/IP)</label><label><input type="checkbox" checked readOnly />QoS 数据包计划程序</label></div><p>宽带连接使用 PPPoE 协议。</p></>}
      {propertiesTab === 'advanced' && <><fieldset><legend>Windows 防火墙</legend><p>Windows 防火墙有助于保护您的计算机。</p></fieldset><fieldset><legend>Internet 连接共享</legend><label><input type="checkbox" checked={false} disabled readOnly />允许其他网络用户通过此计算机的 Internet 连接来连接</label></fieldset></>}
    </div><footer className="broadband-actions"><button className="xp-button broadband-default" onClick={() => { onCredentialsChange(draft); onBack(); }}>确定</button><button className="xp-button" onClick={onBack}>取消</button></footer>
  </div>;
}
