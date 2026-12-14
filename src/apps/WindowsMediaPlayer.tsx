import { useCallback, useEffect, useRef, useState } from 'react';
import { useMediaAudio } from './useMediaAudio';
import { XpIcon } from '../components/XpIcons';
import { XpMediaAsset } from '../components/XpMediaAssets';
import '../themes/xp/media.css';

function mediaTime(value: number): string {
  const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}

export interface MediaTrack {
  id: string;
  name: string;
  src?: string;
  /** Spoken recordings are still selectable, but are never queued as songs. */
  music: boolean;
  attribution?: { title: string; artist: string; sourceUrl: string; license: string; licenseUrl: string; changes: string };
}

export function WindowsMediaPlayer({ tracks, initialTrackId, onPlay }: {
  tracks: MediaTrack[];
  initialTrackId?: string;
  onPlay?: (track: MediaTrack, actor: 'player' | 'system') => void;
}) {
  const app = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [view, setView] = useState<'playing' | 'library'>('playing');
  const [playlistVisible, setPlaylistVisible] = useState(true);
  const [menu, setMenu] = useState<'view' | 'playback' | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(() => initialTrackId ?? tracks[0]?.id ?? null);
  const [volume, setVolume] = useState(0.75);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const continuation = useRef<{ id: string; actor: 'player' | 'system' } | null>(null);
  const track = tracks.find(item => item.id === selectedId);
  const index = tracks.findIndex(item => item.id === selectedId);
  const currentTrack = useRef(track);
  const playCallback = useRef(onPlay);
  currentTrack.current = track;
  playCallback.current = onPlay;
  const { play, pause } = useMediaAudio(audio, track?.src, 'diegeticMusic', () => setPlaybackError(true));
  const trackId = track?.id;
  const source = track?.src;

  const start = useCallback(async (actor: 'player' | 'system' = 'player') => {
    const selected = currentTrack.current;
    if (!selected?.src) return;
    setPlaybackError(false);
    if (await play()) playCallback.current?.(selected, actor);
  }, [play]);

  useEffect(() => {
    if (!tracks.some(item => item.id === selectedId)) setSelectedId(tracks[0]?.id ?? null);
  }, [tracks, selectedId]);

  useEffect(() => {
    setTime(0);
    setDuration(0);
    setPlaybackError(false);
    const next = continuation.current;
    if (next && next.id !== trackId) { continuation.current = null; return; }
    if (next && source) { continuation.current = null; void start(next.actor); }
  }, [trackId, source, start]);

  useEffect(() => {
    if (audio.current) { audio.current.volume = volume; audio.current.muted = muted; }
  }, [volume, muted]);

  useEffect(() => {
    if (!menu) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !app.current?.contains(event.target)) setMenu(null);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [menu]);

  function select(next: number, keepPlaying = Boolean(audio.current && !audio.current.paused && !audio.current.ended), actor: 'player' | 'system' = 'player') {
    if (!tracks.length) return;
    const selected = tracks[(next + tracks.length) % tracks.length];
    if (selected.id === selectedId) return;
    continuation.current = keepPlaying ? { id: selected.id, actor } : null;
    pause();
    setTime(0);
    setDuration(0);
    setPlaybackError(false);
    setSelectedId(selected.id);
  }

  function stop() {
    continuation.current = null;
    pause();
    if (audio.current) audio.current.currentTime = 0;
    setTime(0);
  }

  return <div className="wmp-app" ref={app} onKeyDown={event => {
    if (event.key === 'Escape' && menu) { event.preventDefault(); event.stopPropagation(); setMenu(null); }
  }}>
    <div className="app-menu-bar wmp-menubar">
      <button disabled>文件(F)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'view'} onClick={() => setMenu(value => value === 'view' ? null : 'view')}>查看(V)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'playback'} onClick={() => setMenu(value => value === 'playback' ? null : 'playback')}>播放(P)</button>
      <button disabled>工具(T)</button><button disabled>帮助(H)</button>
      {menu === 'view' && <div className="app-menu-dropdown wmp-view-menu" role="menu">
        <button onClick={() => { setView('playing'); setMenu(null); }}>正在播放(N)</button>
        <button onClick={() => { setView('library'); setMenu(null); }}>媒体库(L)</button>
        <hr />
        <button onClick={() => { setPlaylistVisible(value => !value); setMenu(null); }}>{playlistVisible ? '✓ ' : ''}播放列表(P)</button>
      </div>}
      {menu === 'playback' && <div className="app-menu-dropdown wmp-play-menu" role="menu">
        <button disabled={!track?.src} onClick={() => { setMenu(null); if (isPlaying) { continuation.current = null; pause(); } else void start(); }}>播放/暂停(P)</button>
        <button disabled={!track?.src} onClick={() => { setMenu(null); stop(); }}>停止(S)</button>
        <hr />
        <button disabled={tracks.length < 2} onClick={() => { setMenu(null); select(index - 1); }}>上一首(V)</button>
        <button disabled={tracks.length < 2} onClick={() => { setMenu(null); select(index + 1); }}>下一首(N)</button>
      </div>}
    </div>
    <div className="wmp-main">
      <nav className="wmp-tabs" aria-label="媒体播放器页面">
        <div className="wmp-navigation-mark" aria-hidden="true"><XpIcon name="wmp" size={32} /></div>
        <button className={'wmp-tab ' + (view === 'playing' ? 'active' : '')} aria-current={view === 'playing' ? 'page' : undefined} onClick={() => setView('playing')}>正在播放</button>
        <button className={'wmp-tab ' + (view === 'library' ? 'active' : '')} aria-current={view === 'library' ? 'page' : undefined} onClick={() => setView('library')}>媒体库</button>
        <div className="wmp-navigation-caption">Windows<br />Media Player</div>
      </nav>
      <div className="wmp-stage-col">
        <header className="wmp-page-heading">{view === 'playing' ? '正在播放' : '媒体库'}<span>{view === 'playing' ? (isPlaying ? '播放中' : '本地媒体') : tracks.length + ' 个项目'}</span></header>
        {view === 'playing' ? <div className="wmp-visualizer">
          <div className="wmp-player-emblem" aria-hidden="true"><XpIcon name="wmp" size={48} /></div>
          <div className="wmp-player-wordmark">Windows Media Player</div>
          <div className="wmp-viz-bars" aria-hidden="true"><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /></div>
          <div className="wmp-track">{track?.name ?? '未选择曲目'}</div>
          <div className="wmp-time-lcd">{mediaTime(time)} / {mediaTime(duration)}</div>
        </div> : <div className="wmp-library">
          <div className="wmp-library-heading"><span>名称</span><span>文件类型</span></div>
          {tracks.map((item, i) => <button key={item.id} className={'wmp-library-row ' + (item.id === selectedId ? 'selected' : '')} onClick={() => select(i)}>
            <span><XpIcon name={item.name.toLowerCase().endsWith('.wav') ? 'recorder' : 'wmp'} size={16} /><span>{item.name}{!item.src ? ' (暂不可用)' : ''}</span></span><span>{item.name.toLowerCase().endsWith('.wav') ? 'WAV 音频' : '音频文件'}</span>
          </button>)}
          {!tracks.length && <p className="wmp-library-empty">没有可用的本地媒体。</p>}
        </div>}
        {track?.attribution && <div className="wmp-attribution">
          <span>{track.attribution.title} · {track.attribution.artist}</span>
          <span><a href={track.attribution.sourceUrl} target="_blank" rel="noreferrer">来源</a> · <a href={track.attribution.licenseUrl} target="_blank" rel="noreferrer">{track.attribution.license}</a></span>
        </div>}
        {playbackError && <div className="asset-missing">无法播放此音频文件。</div>}
      </div>
      {playlistVisible && <aside className="wmp-playlist-pane">
        <header>正在播放列表</header>
        <div className="wmp-playlist">{tracks.map((item, i) =>
          <button key={item.id} className={item.id === selectedId ? 'selected' : ''} aria-pressed={item.id === selectedId} onClick={() => select(i)}>
            <span className="wmp-track-number" aria-hidden="true">{i + 1}</span>
            <XpIcon name={item.name.toLowerCase().endsWith('.wav') ? 'recorder' : 'wmp'} size={14} />
            <span>{item.name}{!item.src ? ' (暂不可用)' : ''}</span>
          </button>)}
        </div>
        <footer>{tracks.length} 个项目</footer>
      </aside>}
    </div>
    <div className="wmp-deck">
      <input className="wmp-seek" aria-label="播放进度" type="range" min={0} max={duration || 1}
        value={Math.min(time, duration || 0)} step={0.1} disabled={!track?.src || !duration}
        onChange={event => {
          const value = Number(event.target.value);
          if (audio.current) audio.current.currentTime = value;
          setTime(value);
        }} />
      <div className="wmp-transport-row">
        <div className="wmp-controls">
          <button className="wmp-btn-orb wmp-play-button" aria-label="播放" title="播放" hidden={isPlaying} disabled={!track?.src} onClick={() => void start()}><XpMediaAsset name="wmp-play" /></button>
          <button className="wmp-btn-orb wmp-pause-button" aria-label="暂停" title="暂停" hidden={!isPlaying} disabled={!track?.src} onClick={() => { continuation.current = null; pause(); }}><XpMediaAsset name="wmp-pause" /></button>
          <button className="wmp-stop-button" aria-label="停止" title="停止" disabled={!track?.src} onClick={stop}><XpMediaAsset name="wmp-stop" /></button>
          <span className="wmp-control-divider" aria-hidden="true" />
          <button className="wmp-previous-button" aria-label="上一首" title="上一首" disabled={tracks.length < 2} onClick={() => select(index - 1)}><XpMediaAsset name="wmp-previous" /></button>
          <button className="wmp-next-button" aria-label="下一首" title="下一首" disabled={tracks.length < 2} onClick={() => select(index + 1)}><XpMediaAsset name="wmp-next" /></button>
          <button className="wmp-mute-button" aria-label="静音" aria-pressed={muted} title={muted ? '取消静音' : '静音'} onClick={() => setMuted(value => !value)}><XpMediaAsset name="wmp-mute" /></button>
        </div>
        <span className="wmp-transport-time">{mediaTime(time)}<span>{track?.name ?? ''}</span></span>
        <div className="wmp-footer">
          <label><input aria-label="音量" title="音量" type="range" min={0} max={1} step={0.01} value={volume}
            onChange={event => { setVolume(Number(event.target.value)); setMuted(false); }} /></label>
        </div>
      </div>
    </div>
    <div className="wmp-statusbar"><span>{playbackError ? '无法播放' : isPlaying ? '正在播放' : '就绪'}</span><span>{track?.name ?? ''}</span></div>
    <audio ref={audio} src={source}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
      onLoadedMetadata={event => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      onPlay={() => setIsPlaying(true)}
      onPause={() => setIsPlaying(false)}
      onError={() => { setIsPlaying(false); if (source) setPlaybackError(true); }}
      onEnded={() => {
        setIsPlaying(false);
        if (!track?.music) return;
        // The library includes the user's recordings. Only songs advance automatically.
        for (let step = 1; step < tracks.length; step++) {
          const next = (index + step) % tracks.length;
          if (tracks[next].music) { select(next, true, 'system'); break; }
        }
      }} />
  </div>;
}
