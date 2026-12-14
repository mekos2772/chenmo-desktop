import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import './exploration.css';
import { applyRecorderEffect, createWaveformPeaks, decodeAudioSource, readAudioBlob } from './audioWaveform';
import type { RecorderEffect, WaveformPeak } from './audioWaveform';
import type { RecorderProps } from './contracts';
import { useMediaAudio } from './useMediaAudio';
import { XpMediaAsset } from '../components/XpMediaAssets';
import '../themes/xp/media.css';

interface DecodedRecording {
  source: Blob | string;
  peaks: WaveformPeak[];
  duration: number;
  failed: boolean;
  focus?: {start:number;end:number};
}

function Waveform({ peaks, progress = 0 }: { peaks: WaveformPeak[] | undefined; progress?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      if (!width || !height) return;
      context.fillStyle = '#005500';
      context.fillRect(0, Math.floor(height / 2), width, 1);
      if (peaks?.length) {
        context.fillStyle = '#00e800';
        const scale = Math.max(0, height / 2 - 3);
        peaks.forEach((peak, index) => {
          const left = index * width / peaks.length;
          const top = height / 2 - peak.max * scale;
          const bottom = height / 2 - peak.min * scale;
          context.fillRect(left, top, width / peaks.length + 0.6, Math.max(1 / ratio, bottom - top));
        });
      }
      if (progress > 0 && progress <= 1) {
        context.fillStyle = '#9eff9e';
        context.fillRect(Math.round(progress * width), 0, 1.5, height);
      }
    };
    draw();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
    observer?.observe(canvas);
    window.addEventListener('resize', draw);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', draw);
    };
  }, [peaks, progress]);
  return <canvas ref={canvasRef} className="wave-line" role="img" aria-label="音频波形"
    style={{ display: 'block', top: 0, width: '100%', height: '100%', background: 'transparent' }} />;
}

type Props = Omit<RecorderProps, 'onChange'> & {
  // Later desktops can persist the edit list without embedding a WAV in every autosave.
  onChange?: (audio: Blob | null, operation: RecorderEffect | 'undo', cursor: number) => void;
};

function isActive(app: HTMLElement) {
  return !app.closest('[inert]') && !!app.closest('.xp-window.focused, .series-window-frame.is-focused');
}

export function SoundRecorder({ fileName, src, original, edited: editedValue, dirty = false, onOpen, subtitles, audioSubtitlesEnabled = false, onChange, onPlayback, onStop, onSave, onSaveAs, inspectAudio, onAudition }: Props) {
  const appRef = useRef<HTMLDivElement>(null);
  const wasActive = useRef(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const operationRequest = useRef<AbortController | null>(null);
  const [edited, setEdited] = useState<Blob | null>(editedValue ?? null);
  const [editedUrl, setEditedUrl] = useState<{ blob: Blob; url: string } | null>(null);
  const [decoded, setDecoded] = useState<DecodedRecording | null>(null);
  const [position, setPosition] = useState(0);
  const [menu, setMenu] = useState<'file' | 'edit' | 'effects' | null>(null);
  const [undo, setUndo] = useState<(Blob | null)[]>([]);
  const audition = useRef({ start:0, reported:false });
  const [playing, setPlaying] = useState(false);
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState(false);
  const sourceBlob = edited ?? original;
  const source = sourceBlob ?? src;
  const recording = decoded?.source === source ? decoded : null;
  const duration = recording?.duration ?? 0;
  const loading = Boolean(source && !recording);
  const ready = Boolean(recording && !recording.failed);
  const sourceUrl = sourceBlob ? (editedUrl?.blob === sourceBlob ? editedUrl.url : undefined) : src;
  const { play: playAudio, pause: pauseAudio } = useMediaAudio(audioRef, sourceUrl, 'application', () => setActionError(true));
  const subtitle = playing && audioSubtitlesEnabled ? subtitles?.find(cue => position >= cue.start && position < cue.end) : undefined;

  useLayoutEffect(() => {
    const app = appRef.current!;
    const active = isActive(app);
    if (active && !wasActive.current && !app.contains(document.activeElement)) app.focus({ preventScroll: true });
    wasActive.current = active;
  });
  useEffect(() => { setEdited(editedValue ?? null); }, [editedValue]);
  useEffect(() => { if (!dirty) setUndo([]); }, [dirty]);

  useEffect(() => {
    if (!menu) return;
    const dismiss = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !appRef.current?.querySelector('.app-menu-bar')?.contains(event.target)) setMenu(null);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [menu]);

  useEffect(() => {
    if (!sourceBlob) {
      setEditedUrl(null);
      return;
    }
    const url = URL.createObjectURL(sourceBlob);
    setEditedUrl({ blob: sourceBlob, url });
    return () => URL.revokeObjectURL(url);
  }, [sourceBlob]);

  useEffect(() => {
    const request = new AbortController();
    audition.current = {start:0,reported:false};
    setPosition(0);
    setPlaying(false);
    setWorking(false);
    setActionError(false);
    if (source) {
      void decodeAudioSource(source, request.signal).then(clip => {
        if (request.signal.aborted) return;
        setDecoded({
          source,
          peaks: createWaveformPeaks(clip.channels),
          duration: (clip.channels[0]?.length ?? 0) / clip.sampleRate,
          failed: false,
          focus: inspectAudio?.(clip.channels[0],clip.sampleRate),
        });
      }).catch(() => {
        if (!request.signal.aborted) setDecoded({ source, peaks: [], duration: 0, failed: true });
      });
    } else {
      setDecoded(null);
    }
    return () => {
      request.abort();
      operationRequest.current?.abort();
      operationRequest.current = null;
    };
  }, [source, inspectAudio]);

  async function edit(effect: RecorderEffect) {
    if (!source || !ready || operationRequest.current) return;
    // A disabled or unmounted menu item would otherwise leave Ctrl+Z on the document body.
    appRef.current?.focus({ preventScroll: true });
    setMenu(null);
    const request = new AbortController();
    operationRequest.current = request;
    setWorking(true);
    setActionError(false);
    pauseAudio();
    try {
      const blob = await applyRecorderEffect(source, effect, request.signal, position);
      if (request.signal.aborted) return;
      setUndo(items=>[...items.slice(-3),dirty ? edited : null]);
      setEdited(blob);
      onChange?.(blob, effect, position);
    } catch {
      if (!request.signal.aborted) setActionError(true);
    } finally {
      if (operationRequest.current === request) {
        operationRequest.current = null;
        setWorking(false);
      }
    }
  }

  function undoEdit() {
    if (working || !undo.length) return;
    appRef.current?.focus({ preventScroll: true });
    pauseAudio();
    const previous = undo.at(-1) ?? null;
    setMenu(null); setUndo(items=>items.slice(0,-1)); setEdited(previous); onChange?.(previous, 'undo', position);
  }

  function trackPosition(audio:HTMLAudioElement) {
    setPosition(audio.currentTime);
    const focus = recording?.focus;
    if (!focus || audition.current.reported || audio.seeking || audition.current.start > focus.start + .04) return;
    // An actual played range must straddle the sound. Dragging the slider
    // across it, or loading a file and leaving it paused, is not listening.
    for (let i=0; i<audio.played.length; i++) {
      if (audio.played.start(i) <= focus.start + .04 && audio.played.end(i) >= focus.end - .02) {
        audition.current.reported = true;
        onAudition?.(focus.start,focus.end,duration);
        break;
      }
    }
  }

  async function saveAudio(callback: RecorderProps['onSave']) {
    if (!source || !callback || operationRequest.current) return;
    appRef.current?.focus({ preventScroll: true });
    const request = new AbortController();
    operationRequest.current = request;
    setWorking(true);
    setActionError(false);
    try {
      const blob = await readAudioBlob(source, request.signal);
      if (!request.signal.aborted) await callback(blob);
    } catch {
      if (!request.signal.aborted) setActionError(true);
    } finally {
      if (operationRequest.current === request) {
        operationRequest.current = null;
        setWorking(false);
      }
    }
  }

  async function play() {
    const audio = audioRef.current;
    if (!audio || !ready || working) return;
    setActionError(false);
    if(await playAudio())onPlayback?.();
  }

  function seek(value: number) {
    const audio = audioRef.current;
    const next = Math.max(0, Math.min(value, duration));
    audition.current.start = next;
    if (audio && Number.isFinite(audio.duration)) audio.currentTime = next;
    setPosition(next);
  }

  function stop() {
    pauseAudio();
    seek(0);
    onStop?.();
  }

  const canSeek = ready && Boolean(sourceUrl) && !working;
  function waveSeek(event: PointerEvent<HTMLDivElement>) {
    if (!canSeek || !event.isPrimary) return;
    const wave = event.currentTarget;
    if (event.type === 'pointerdown' && event.button === 0) {
      wave.setPointerCapture(event.pointerId);
      appRef.current?.focus({ preventScroll: true });
    }
    if (!wave.hasPointerCapture(event.pointerId)) return;
    const bounds = wave.getBoundingClientRect();
    seek((event.clientX - bounds.left) / bounds.width * duration);
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || !isActive(event.currentTarget)) return;
    if (event.ctrlKey || event.metaKey) {
      const key = event.key.toLowerCase();
      if ((key !== 'z' || event.shiftKey) && key !== 's') return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat || working) return;
      if (key === 'z') undoEdit();
      else if (ready && (event.shiftKey || edited)) {
        setMenu(null);
        void saveAudio(event.shiftKey ? onSaveAs : onSave);
      }
      return;
    }
    const audio = audioRef.current;
    if (event.key === 'Escape' && menu) {
      setMenu(null);
      event.currentTarget.focus({ preventScroll: true });
    } else if ((event.target as HTMLElement).closest('.app-menu-bar, .recorder-save, .recorder-save-as')) {
      // Allow the focused button's native Space click, but no desktop shortcut.
      if (event.key === ' ') event.stopPropagation();
      return;
    }
    else if (menu || !canSeek || !audio) return;
    else if (event.key === ' ') {
      if (!event.repeat) {
        if (audio.paused) void play();
        else { pauseAudio(); setPosition(audio.currentTime); }
      }
    } else if (event.key === 'Home') seek(0);
    else if (event.key === 'End') seek(duration);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const step = event.shiftKey ? 0.1 : 1;
      seek(audio.currentTime + (event.key === 'ArrowLeft' ? -step : step));
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  return <div className="recorder-app" ref={appRef} tabIndex={-1} onKeyDown={keyDown}>
    <div className="app-menu-bar">
      <button aria-haspopup="menu" aria-expanded={menu === 'file'} disabled={working} onClick={() => setMenu(value => value === 'file' ? null : 'file')}>文件(F)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'edit'} disabled={!ready || working} onClick={()=>setMenu(value=>value==='edit'?null:'edit')}>编辑(E)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'effects'} disabled={!source || working || loading || !ready} onClick={() => setMenu(value => value === 'effects' ? null : 'effects')}>效果(S)</button>
      <button disabled>帮助(H)</button>
      {menu === 'file' && <div className="app-menu-dropdown recorder-file-menu" role="menu">
        <button disabled={!onOpen || working} onClick={() => { setMenu(null); onOpen?.(); }}>打开(O)…</button>
        <hr />
        <button disabled={!edited || working || !onSave} onClick={() => { setMenu(null); void saveAudio(onSave); }}>保存(S)</button>
        <button disabled={!ready || working || !onSaveAs} onClick={() => { setMenu(null); void saveAudio(onSaveAs); }}>另存为(A)…</button>
      </div>}
      {menu === 'edit' && <div className="app-menu-dropdown recorder-edit-menu" role="menu">
        <button disabled={!undo.length || working} onClick={undoEdit}>撤销(U)　Ctrl+Z</button>
        <hr />
        <button disabled={position<=0 || position>=duration} onClick={()=>void edit('trim-start')}>删除当前位置以前的内容(B)</button>
        <button disabled={position<=0 || position>=duration} onClick={()=>void edit('trim-end')}>删除当前位置以后的内容(A)</button>
      </div>}
      {menu === 'effects' && <div className="app-menu-dropdown recorder-effects-menu" role="menu">
        <button disabled={!ready || working} onClick={() => void edit('slow')}>减速(按 50%)(D)</button>
        <button disabled={!ready || working} onClick={() => void edit('fast')}>加速(按 100%)(I)</button>
        <hr />
        <button disabled={!ready || working} onClick={() => void edit('reverse')}>反向(R)</button>
      </div>}
    </div>
    {sourceUrl && <audio ref={audioRef} src={sourceUrl}
      onTimeUpdate={event => trackPosition(event.currentTarget)}
      onPlaying={event => { setPosition(event.currentTarget.currentTime); setPlaying(true); }}
      onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)} onWaiting={() => setPlaying(false)}
      onError={() => { setPlaying(false); setActionError(true); }} />}
    <div className="recorder-deck">
      <div className="recorder-wave" data-ready={canSeek} title="单击或拖动波形定位，空格播放或暂停"
        onPointerDown={waveSeek} onPointerMove={waveSeek}>
        <Waveform peaks={recording?.failed ? undefined : recording?.peaks} progress={duration > 0 ? Math.min(1, position / duration) : 0} />
      </div>
      <div className="recorder-readouts">
        <div className="recorder-meter"><span className="recorder-meter-label">位置：</span><span className="recorder-lcd">{Math.min(position, duration).toFixed(2)} 秒</span></div>
        <div className="recorder-meter"><span className="recorder-meter-label">长度：</span><span className="recorder-lcd">{duration.toFixed(2)} 秒</span></div>
      </div>
    </div>
    <div className="recorder-slider-wrap">
      <input className="recorder-seek" aria-label="播放位置" type="range" min={0} max={duration || 1} step={0.01}
        title="左右键前后 1 秒，按住 Shift 微调 0.1 秒，Home 回到开头" aria-valuetext={`${position.toFixed(2)} 秒`}
        value={Math.min(position, duration)} disabled={!canSeek} onChange={event => seek(Number(event.target.value))} />
      <div className="recorder-ticks" aria-hidden="true" />
    </div>
    <div className="recorder-controls">
      <button className="xp-button recorder-transport" aria-label="跳到开头" title="跳到开头" disabled={!ready || working} onClick={() => seek(0)}><XpMediaAsset name="recorder-start" /></button>
      <button className="xp-button recorder-transport" aria-label="跳到结尾" title="跳到结尾" disabled={!ready || working} onClick={() => seek(duration)}><XpMediaAsset name="recorder-end" /></button>
      <button className="xp-button recorder-transport" aria-label="播放" title="播放" disabled={!ready || !sourceUrl || working} onClick={() => void play()}><XpMediaAsset name="recorder-play" /></button>
      <button className="xp-button recorder-transport" aria-label="停止" title="停止" disabled={!ready || !sourceUrl} onClick={stop}><XpMediaAsset name="recorder-stop" /></button>
      <span className="recorder-control-divider" aria-hidden="true" />
      <button className="xp-button recorder-save" aria-label="保存" title="保存" disabled={!edited || working || !onSave} onClick={() => void saveAudio(onSave)}>保存</button>
      <button className="xp-button recorder-save-as" aria-label="另存为…" title="另存为…" disabled={!ready || working || !onSaveAs} onClick={() => void saveAudio(onSaveAs)}>另存为…</button>
    </div>
    <div className="recorder-status"><span className="recorder-dirty-flag" title={fileName}>{dirty ? '未保存' : fileName}</span><span className="recorder-hint" title="左右键前后 1 秒，Shift + 左右键微调">空格：播放/暂停</span><span>{playing ? '正在播放' : position > 0 && position < duration ? '已暂停' : '就绪'}</span></div>
    {subtitle && <div className="recorder-subtitles" role="status">{subtitle.text}</div>}
    {!source && <div className="asset-missing">该录音文件暂不可用。</div>}
    {(recording?.failed || actionError) && <div className="asset-missing">无法读取此音频文件。</div>}
    {(working || loading) && <div className="asset-missing">正在处理音频…</div>}
  </div>;
}
