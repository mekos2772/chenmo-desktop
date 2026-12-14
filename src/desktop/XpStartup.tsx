import type { ComputerPhase } from '../engine/computerTypes';
import '../themes/xp/startup-network.css';

export interface XpStartupProps {
  phase: ComputerPhase;
  avatarUrl: string;
  userName?: string;
  onLogin: () => void;
  onPower: () => void;
  onWake: () => void;
}

const artwork = '/assets/themes/xp/startup-original/';

/** The host owns every transition, timer and sound; this surface only displays its phase. */
export function XpStartup({ phase, avatarUrl, userName = '陈默', onLogin, onPower, onWake }: XpStartupProps) {
  if (phase === 'desktop') return null;
  if (phase === 'off') return <div className="xp-startup xp-startup-off"><button className="xp-machine-power" aria-label="启动计算机" onClick={onPower}><img src={artwork + 'logon-power.png'} width={26} height={26} alt="" draggable={false} /><span>启动计算机</span></button></div>;
  if (phase === 'standby') return <div className="xp-startup xp-startup-standby"><button className="xp-wake-surface" aria-label="唤醒计算机" onClick={onWake} onKeyDown={event => { if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key !== 'Tab') { event.preventDefault(); event.stopPropagation(); onWake(); } }} autoFocus /></div>;
  // The reference has no verified firmware screen; keep POST black instead of inventing a BIOS.
  if (phase === 'bios') return <div className="xp-startup xp-bios" aria-label="计算机自检" />;
  if (phase === 'boot') return <div className="xp-startup xp-boot-screen" aria-label="Windows XP 启动"><img className="xp-boot-original" src={artwork + 'boot-screen.png'} alt="Microsoft Windows XP" draggable={false} /><div className="xp-boot-progress" aria-label="正在启动"><img src={artwork + 'boot-progress.png'} width={22} height={9} alt="" draggable={false} /></div></div>;
  const users = phase === 'users';
  const message = phase === 'logging-off' ? '正在注销…' : phase === 'restarting' ? 'Windows 正在重新启动…' : '欢迎使用';
  return <div className={'xp-startup xp-logon-screen' + (users ? ' xp-logon-users' : '')} aria-label={users ? 'Windows 用户登录' : message}>
    <div className="xp-logon-top" />
    <div className="xp-logon-main">
      {users ? <><div className="xp-logon-brand"><img src={artwork + 'logon-brand.png'} alt="Microsoft Windows XP" width={137} height={86} draggable={false} /><p>要开始，请单击您的用户名</p></div><div className="xp-logon-rule" /><div className="xp-logon-accounts"><button className="xp-logon-account" aria-label={userName} onClick={onLogin} autoFocus><span className="xp-logon-avatar"><img src={avatarUrl} alt="" draggable={false} /></span><span>{userName}</span></button></div></> : <span className="xp-logon-message" role="status">{message}</span>}
    </div>
    <footer className="xp-logon-bottom">{users && <><button className="xp-logon-power" onClick={onPower}><img src={artwork + 'logon-power.png'} alt="" width={26} height={26} draggable={false} /><span>关闭计算机</span></button><span className="xp-logon-footer-copy">登录后，可以使用“控制面板”添加或更改帐户。</span></>}</footer>
  </div>;
}
