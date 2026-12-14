import { useEffect, useRef, useState } from 'react';
import type { JSX, PointerEvent as ReactPointerEvent } from 'react';
import type { PhotoId, PhotoProps } from '../core/types';
import './photo.css';

export type PhotoPoint = Readonly<{ x: number; y: number }>;
export type PhotoStroke = Readonly<{
  mode: 'add' | 'remove';
  radius: number;
  points: readonly PhotoPoint[];
}>;

export type PhotoRenderOptions = PhotoProps & Readonly<{
  strokes?: readonly PhotoStroke[];
  /** Separate family image for the light controls. */
  variant?: 'flowerMarket';
}>;

/** Stable runtime paths.  The files are same-origin so the viewer can also
 * export the pixels to a canvas without tainting it. */
export const photoUrls: Record<PhotoId, string> = {
  night: '/assets/series/photos/night.jpg',
  original: '/assets/series/photos/original.jpg',
  soft: '/assets/series/photos/soft.jpg',
  faded: '/assets/series/photos/faded.jpg',
  room: '/assets/series/photos/room.jpg',
  sunset: '/assets/series/photos/sunset.jpg',
  trip: '/assets/series/photos/trip.jpg',
  dinner: '/assets/series/photos/dinner.jpg',
  campus: '/assets/series/photos/campus.jpg',
  couple: '/assets/series/photos/couple.jpg',
  family: '/assets/series/photos/family.jpg',
  chair: '/assets/series/photos/chair.jpg',
  class: '/assets/series/photos/class.jpg',
};

export const nightMaskUrl = '/assets/series/photos/night-mask.png';
export const nightCollageUrl = '/assets/series/photos/night-collage.jpg';
export const flowerMarketUrl = '/assets/series/photos/flower-market.jpg';

/** Authored crops in the same 1600 × 1200 coordinate space as the JPEGs. */
function crop(x: number, y: number, width: number, height: number) {
  return { x: x / 1600, y: y / 1200, width: width / 1600, height: height / 1200 };
}

export const nightFaces = [
  crop(135, 563, 241, 278), crop(459, 514, 240, 250), crop(793, 344, 223, 246),
  crop(525, 789, 201, 243), crop(908, 697, 261, 293), crop(1156, 415, 260, 278),
] as const;

export const campusDetails = {
  eye: crop(166, 432, 86, 64),
  mouth: crop(214, 555, 101, 51),
  fingers: crop(1196, 652, 163, 146),
} as const;

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, Number.isFinite(value) ? value : low));
}

function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => {
      imageCache.delete(url);
      reject(new Error(`照片资源无法读取: ${url}`));
    };
    image.src = url;
  });
  imageCache.set(url, promise);
  return promise;
}

function applyExposure(canvas: HTMLCanvasElement, exposure: number): void {
  if (!exposure) return;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('照片画布不可用');
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const gain = 2 ** clamp(exposure, 0, 5);
  const lut = Uint8ClampedArray.from({length: 256}, (_, index) => {
    const value = index / 255;
    const linear = gain * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 255 * (linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055);
  });
  for (let index = 0; index < pixels.data.length; index += 4) {
    pixels.data[index] = lut[pixels.data[index]];
    pixels.data[index + 1] = lut[pixels.data[index + 1]];
    pixels.data[index + 2] = lut[pixels.data[index + 2]];
  }
  context.putImageData(pixels, 0, 0);
}

function drawMask(mask: HTMLImageElement, width: number, height: number, strokes?: readonly PhotoStroke[]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('照片遮罩画布不可用');
  context.drawImage(mask, 0, 0, width, height);
  for (const stroke of strokes ?? []) {
    if (!stroke.points.length) continue;
    context.save();
    context.strokeStyle = stroke.mode === 'add' ? 'rgba(255,255,255,1)' : 'rgba(0,0,0,1)';
    context.lineWidth = Math.max(1, clamp(stroke.radius, 0.001, 0.5) * width * 2);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    stroke.points.forEach((point, index) => {
      const x = clamp(point.x, 0, 1) * width;
      const y = clamp(point.y, 0, 1) * height;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    if (stroke.points.length === 1) context.lineTo(clamp(stroke.points[0].x, 0, 1) * width + 0.01, clamp(stroke.points[0].y, 0, 1) * height);
    context.stroke();
    context.restore();
  }
  return canvas;
}

function compositeBackgroundBlur(source: HTMLCanvasElement, mask: HTMLCanvasElement, blur: number): void {
  const softened = document.createElement('canvas');
  softened.width = source.width;
  softened.height = source.height;
  const softenedContext = softened.getContext('2d');
  if (!softenedContext) throw new Error('照片模糊画布不可用');
  softenedContext.filter = `blur(${Math.round(clamp(blur, 0, 100) * 0.28)}px)`;
  softenedContext.drawImage(source, 0, 0);
  // JPEG/PNG sources are opaque, so destination-in would ignore the grayscale
  // value and retain every pixel.  Blend the two actual ImageData buffers using
  // the mask's red channel (white foreground, black background) instead.
  const sourceContext = source.getContext('2d');
  if (!sourceContext) throw new Error('照片像素读取失败');
  const sourcePixels = sourceContext.getImageData(0, 0, source.width, source.height);
  const softenedPixels = softenedContext.getImageData(0, 0, source.width, source.height);
  const maskContext = mask.getContext('2d');
  if (!maskContext) throw new Error('照片遮罩读取失败');
  const maskPixels = maskContext.getImageData(0, 0, source.width, source.height);
  for (let index = 0; index < sourcePixels.data.length; index += 4) {
    const foreground = maskPixels.data[index] / 255;
    const background = 1 - foreground;
    sourcePixels.data[index] = Math.round(sourcePixels.data[index] * foreground + softenedPixels.data[index] * background);
    sourcePixels.data[index + 1] = Math.round(sourcePixels.data[index + 1] * foreground + softenedPixels.data[index + 1] * background);
    sourcePixels.data[index + 2] = Math.round(sourcePixels.data[index + 2] * foreground + softenedPixels.data[index + 2] * background);
  }
  sourceContext.putImageData(sourcePixels, 0, 0);
}

function sourceUrl({ id, variant }: PhotoRenderOptions) {
  return id === 'family' && variant === 'flowerMarket' ? flowerMarketUrl : photoUrls[id];
}

const latestRender = new WeakMap<HTMLCanvasElement, symbol>();

/** Draws the requested JPEG into a caller-owned canvas, applying exposure
 * directly to the decoded pixels of that source. */
export async function renderPhoto(canvas: HTMLCanvasElement, options: PhotoRenderOptions): Promise<void> {
  const request = Symbol();
  latestRender.set(canvas, request);
  const blur = clamp(options.blur ?? 0, 0, 100);
  const needMask = blur > 0 && ['night', 'original', 'soft', 'faded'].includes(options.id);
  const [image, mask] = await Promise.all([loadImage(sourceUrl(options)), needMask ? loadImage(nightMaskUrl) : undefined]);
  if (latestRender.get(canvas) !== request) return;
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('照片画布不可用');
  context.clearRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  applyExposure(canvas, options.exposure ?? 0);
  if (mask) {
    const maskCanvas = drawMask(mask, width, height, options.strokes);
    compositeBackgroundBlur(canvas, maskCanvas, blur);
  }
}

export type PhotoComponentProps = PhotoRenderOptions;

export function Photo({ id, exposure = 0, blur = 0, zoom, className, alt, onReady, strokes, variant }: PhotoComponentProps): JSX.Element {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number; left: number; top: number } | undefined>(undefined);
  const [internalZoom, setInternalZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const readyRef = useRef(onReady);
  useEffect(() => { readyRef.current = onReady; }, [onReady]);
  const effectiveZoom = clamp(zoom ?? internalZoom, 0.25, 4);

  useEffect(() => {
    dragRef.current = undefined;
    setInternalZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [id, variant, zoom]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || zoom !== undefined || alt === '' || frame.closest('button, a, [role="button"], [role="listbox"]')) return;
    function onWheel(event: WheelEvent) {
      if (!frame || frame.clientWidth < 220 || frame.clientHeight < 160 || !event.deltaY) return;
      if (event.cancelable) event.preventDefault();
      setInternalZoom(value => clamp(value + (event.deltaY < 0 ? 0.15 : -0.15), 0.25, 4));
      setOffset({ x: 0, y: 0 });
    }
    // React delegates wheel input passively. A local listener lets the full
    // viewer zoom while thumbnails leave scrolling to their containing list.
    frame.addEventListener('wheel', onWheel, { passive: false });
    return () => frame.removeEventListener('wheel', onWheel);
  }, [zoom, alt]);

  useEffect(() => {
    let active = true;
    setFailed(false);
    const canvas = canvasRef.current;
    if (!canvas) return () => { active = false; };
    renderPhoto(canvas, { id, exposure, blur, strokes, variant })
      .then(() => {
        if (!active) return;
        readyRef.current?.();
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; latestRender.delete(canvas); };
  }, [id, exposure, blur, strokes, variant]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (effectiveZoom <= 1 || !event.isPrimary || event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: offset.x, top: offset.y };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const start = dragRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const { clientWidth: w, clientHeight: h } = event.currentTarget;
    const dx = Math.max(0, (Math.min(w, h * 4 / 3) * effectiveZoom - w) / 2);
    const dy = Math.max(0, (Math.min(h, w * 3 / 4) * effectiveZoom - h) / 2);
    setOffset({ x: clamp(start.left + event.clientX - start.x, -dx, dx), y: clamp(start.top + event.clientY - start.y, -dy, dy) });
  }

  return <div ref={frameRef} className={`photo-frame${className ? ` ${className}` : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onLostPointerCapture={() => { dragRef.current = undefined; }} data-photo-id={id} data-zoom={effectiveZoom} data-pan={effectiveZoom > 1}>
    {failed && <div className="photo-missing" role="img" aria-label={alt ?? id}>照片暂不可用</div>}
    <canvas key={sourceUrl({ id, variant })} ref={canvasRef} className="photo-canvas" role="img" aria-label={alt ?? id} style={{ display: failed ? 'none' : 'block', transform: `translate(${offset.x}px, ${offset.y}px) scale(${effectiveZoom})` }} />
  </div>;
}
