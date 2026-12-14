import { useRef } from 'react';
import { cast } from '../../locales/cast';

const time = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
interface OpeningProps {
  savedTime?: number;
  loading: boolean;
  error: string;
  onStart: () => void;
  onContinue: () => void;
}

export function EveningOpening({ savedTime, loading, error, onStart, onContinue }: OpeningProps) {
  const confirm = useRef<HTMLDialogElement>(null);
  const hasSave = savedTime !== undefined;
  return <div className="evening-opening" aria-label="陈默的电脑">
    <div className="evening-room">
      <div className="room-window" aria-hidden="true"><i/><i/><i/></div>
      <div className="room-light" aria-hidden="true"/>
      <div className="room-desk" aria-hidden="true"/>
      <div className="room-books" aria-hidden="true"><i>数学　错题集</i><i>语文　总复习</i><i>英 汉 词 典</i></div>
      <div className="room-clock" aria-label="故事时间">{hasSave ? time.format(savedTime) : '22:30'}</div>
      <div className="room-monitor">
        <div className="room-camera" aria-hidden="true"><i/></div>
        <div className="room-screen">
          <p className="room-date">2008 年 6 月 6 日　星期五</p>
          <h1>windows.old</h1>
          <p className="room-chapter">第一章　空椅与录音机</p>
          <p className="room-premise">明天高考。{cast.akai}问，考完还去不去网吧。<br/>刚才在 QQ 上，我只回了个“嗯”。</p>
        </div>
        <div className="room-brand" aria-hidden="true">CRT　17″</div>
        <button className="room-power-key" disabled={loading || Boolean(error && !hasSave)} aria-label={hasSave ? '继续游戏' : '开始游戏'} onClick={hasSave ? onContinue : onStart}>
          {loading ? '读取中…' : hasSave ? '继续游戏' : '打开电脑'}<span aria-hidden="true" />
        </button>
      </div>
      <div className="room-keyboard" aria-hidden="true"/><div className="room-mouse" aria-hidden="true"/>
      <div className="room-notes"><span>陈默　　高三（3）班</span><strong>6 月 7 日　语文 09:00</strong><span>橡皮分一半给{cast.akai}</span></div>
    </div>
    <footer className="evening-footer"><span>双击打开　·　Esc 暂停、字幕和惊吓设置<br/>账号和视频均为游戏内容，无需真实账号、摄像头或麦克风</span>
      {hasSave && <button className="evening-restart" aria-label="开始新游戏" onClick={() => confirm.current?.showModal()}>重新开始</button>}
    </footer>
    {error && <p role="alert" className="room-error">{error}</p>}
    <dialog ref={confirm} className="evening-confirm" aria-label="重新开始">
      <p>重新开始会替换当前进度，包括虚拟电脑里修改过的文件。要重新开始吗？</p>
      <form method="dialog"><button autoFocus>取消</button><button onClick={onStart}>确认重新开始</button></form>
    </dialog>
  </div>;
}
