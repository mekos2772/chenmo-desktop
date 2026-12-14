import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { ImageViewerProps } from './contracts';
import { XpMediaAsset } from '../components/XpMediaAssets';
import './exploration.css';

const zoomSteps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];
const fitStep = zoomSteps.indexOf(1);

export function ImageViewer({ fileName, src, image, onPrevious, onNext }: ImageViewerProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [step, setStep] = useState(fitStep);
  const [rotation, setRotation] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const [imageUrl, setImageUrl] = useState<string>();
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    if (!image) { setImageUrl(undefined); return; }
    const url = URL.createObjectURL(image);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  const source = imageUrl ?? src;
  const sideways = rotation % 180 !== 0;
  const width = sideways ? natural.height : natural.width;
  const height = sideways ? natural.width : natural.height;
  const scale = width && height ? Math.min(viewport.width / width, viewport.height / height, 1) * zoomSteps[step] : 0;
  const ready = Boolean(source && !loadFailed && scale > 0);

  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    if (canvas.closest('.xp-window.focused:not([inert])')) canvas.focus({ preventScroll: true });
    // Measure logical desktop pixels, including the space a zoomed scrollbar occupies.
    const measure = () => {
      if (canvas.offsetWidth && canvas.offsetHeight) setViewport({ width: canvas.offsetWidth, height: canvas.offsetHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas, { box: 'border-box' });
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
    canvas.scrollTop = (canvas.scrollHeight - canvas.clientHeight) / 2;
  }, [scale, rotation]);

  function changeZoom(direction: number) {
    setStep(value => Math.max(0, Math.min(zoomSteps.length - 1, value + direction)));
  }
  useEffect(() => {
    const canvas = canvasRef.current!;
    function wheel(event: WheelEvent) {
      if (!ready || !event.deltaY || event.ctrlKey || event.metaKey || !canvas.closest('.xp-window.focused')) return;
      event.preventDefault();
      changeZoom(event.deltaY < 0 ? 1 : -1);
    }
    canvas.addEventListener('wheel', wheel, { passive: false });
    return () => canvas.removeEventListener('wheel', wheel);
  }, [ready]);

  function fit() { setStep(fitStep); setRotation(0); }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing || !event.currentTarget.closest('.xp-window.focused')) return;
    // A held arrow must not run through more files than the player chose to open.
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (!event.repeat) (event.key === 'ArrowLeft' ? onPrevious : onNext)?.();
    } else if (ready && (event.key === '+' || event.key === '=')) changeZoom(1);
    else if (ready && event.key === '-') changeZoom(-1);
    else if (ready && event.key === '0') fit();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
  function beginPan(event: PointerEvent<HTMLDivElement>) {
    const canvas = event.currentTarget;
    if (event.button || !event.isPrimary || (canvas.scrollWidth <= canvas.clientWidth && canvas.scrollHeight <= canvas.clientHeight)) return;
    canvas.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: canvas.scrollLeft, top: canvas.scrollTop };
  }
  function pan(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (start?.id !== event.pointerId) return;
    const canvas = event.currentTarget;
    const ratio = canvas.offsetWidth / canvas.getBoundingClientRect().width;
    canvas.scrollLeft = start.left - (event.clientX - start.x) * ratio;
    canvas.scrollTop = start.top - (event.clientY - start.y) * ratio;
  }

  return <div className="image-viewer" onKeyDown={keyDown}>
    <div className="image-canvas" ref={canvasRef} tabIndex={0} aria-label="图片浏览区" data-zoomed={step > fitStep}
      onPointerDown={beginPan} onPointerMove={pan} onLostPointerCapture={() => { drag.current = null; }}>
      {source && !loadFailed
        ? <div className="image-sheet" style={{ width: width * scale, height: height * scale }}>
          <img className="image-photo" src={source} alt={fileName} draggable={false}
            onLoad={({ currentTarget }) => setNatural({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })}
            onError={() => setLoadFailed(true)}
            style={{ width: natural.width * scale, height: natural.height * scale, transform: `translate(-50%, -50%) rotate(${rotation}deg)` }} />
        </div>
        : <div className="missing-image">{fileName}<br />该图片文件暂不可用。</div>}
    </div>
    <div className="image-toolbar" role="toolbar" aria-label="图片工具栏">
      <button onClick={onPrevious} disabled={!onPrevious} aria-label="上一张" title="上一张 (左箭头)"><XpMediaAsset name="viewer-previous" /></button>
      <button onClick={onNext} disabled={!onNext} aria-label="下一张" title="下一张 (右箭头)"><XpMediaAsset name="viewer-next" /></button>
      <span className="toolbar-separator" />
      <button onClick={fit} disabled={!ready} aria-label="最佳匹配" title="最佳匹配 (0)"><XpMediaAsset name="viewer-fit" /></button>
      <button onClick={() => changeZoom(-1)} disabled={!ready || step === 0} aria-label="缩小" title="缩小 (-)"><XpMediaAsset name="viewer-zoom-out" /></button>
      <button onClick={() => changeZoom(1)} disabled={!ready || step === zoomSteps.length - 1} aria-label="放大" title="放大 (+)"><XpMediaAsset name="viewer-zoom-in" /></button>
      <span className="toolbar-separator" />
      <button onClick={() => setRotation(r => (r + 90) % 360)} disabled={!ready} aria-label="旋转" title="顺时针旋转"><XpMediaAsset name="viewer-rotate" /></button>
      <span className="image-zoom-label" title={ready ? `原图 ${natural.width} × ${natural.height} 像素` : undefined}>{ready ? `${Math.round(scale * 100)}%` : ''}</span>
    </div>
    <div className="image-status" title={fileName} aria-live="polite">{fileName}</div>
  </div>;
}
