import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Context, PhotoId } from '../core/types';
import { Photo, renderPhoto, type PhotoStroke } from '../photos/Photo';
import { storyStamp } from '../core/story';
import { ADJUSTED_FILENAME, ADJUSTED_PATH, getFactList, recordPlayerAction } from './model';
import './recovery.css';

type EditableSource = 'family' | 'night';
interface SavedCopy {
  name: string;
  path: string;
  data: string;
  source: EditableSource | 'original';
  exposure: number;
  blur: number;
  strokes: PhotoStroke[];
  sizeBytes: number;
  savedAt: string;
}

function readCopies(ctx: Context): SavedCopy[] {
  try {
    const value: unknown = JSON.parse(ctx.str('c8.photo.savedCopies', '[]'));
    return Array.isArray(value) ? value.filter((row): row is SavedCopy => Boolean(row) && typeof row === 'object'
      && typeof (row as SavedCopy).name === 'string' && typeof (row as SavedCopy).data === 'string'
      && typeof (row as SavedCopy).path === 'string') : [];
  } catch { return []; }
}

function readStrokes(raw: string): PhotoStroke[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((row): row is PhotoStroke => Boolean(row) && typeof row === 'object'
      && ((row as PhotoStroke).mode === 'add' || (row as PhotoStroke).mode === 'remove')
      && typeof (row as PhotoStroke).radius === 'number' && Array.isArray((row as PhotoStroke).points)) : [];
  } catch { return []; }
}

function pointFromPointer(event: ReactPointerEvent<HTMLCanvasElement>): { x: number; y: number } {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
    y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)),
  };
}

export interface PhotoStudioProps { ctx: Context; }

export function PhotoStudio({ ctx }: PhotoStudioProps) {
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeStroke = useRef<PhotoStroke | undefined>(undefined);
  const recoveredAvailable = ctx.has('c7.rescued') && !ctx.has('c8.photo.recoveredDeleted');
  const recoveredData = ctx.str('c8.photo.recoveredData');
  const copies = readCopies(ctx);
  const deletedNames = getFactList(ctx.state.facts, 'c8.photo.deletedFiles');
  const adjusted = ctx.str('c9.photo.editedData');
  const restoring = ctx.has('c8.photo.draft');
  const closePrompt = ctx.has('c8.photo.closePrompt');
  const [source, setSource] = useState<EditableSource>(()=>ctx.str('c8.photo.draft')==='night' ? 'night' : 'family');
  const [exposure, setExposure] = useState(()=>restoring?ctx.num('c8.photo.draftExposure'):0);
  const [blur, setBlur] = useState(()=>restoring?ctx.num('c8.photo.draftBlur'):0);
  const [strokes, setStrokes] = useState<PhotoStroke[]>(() => readStrokes(ctx.str('c8.photo.strokes', '[]')));
  const [brushMode, setBrushMode] = useState<'add' | 'remove'>('add');
  const [brushPixels, setBrushPixels] = useState(72);
  const [editorOpen, setEditorOpen] = useState(restoring);
  const [copyOpen, setCopyOpen] = useState<SavedCopy | null>(null);
  const [compare, setCompare] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dirty, setDirty] = useState(restoring);
  const [discardDialog, setDiscardDialog] = useState(false);
  const [overwriteName, setOverwriteName] = useState('');
  const [deleteName, setDeleteName] = useState('');
  const [fileName, setFileName] = useState(()=>ctx.str('c8.photo.draftName','春天_花市_亮一点.jpg'));
  const [notice, setNotice] = useState('');

  const chosenPhotoId: PhotoId = source === 'family' ? 'family' : 'night';
  const sourcePath = source === 'family'
    ? 'C:\\Users\\陈默\\Pictures\\2025\\春天_花市.jpg'
    : 'C:\\Users\\陈默\\Pictures\\照片待整理\\2011-05_社团夜拍_硬盘版.jpg';
  const brushRadius = brushPixels / 1600;

  useEffect(() => {
    if (!editorOpen || copyOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let active = true;
    setReady(false);
    setFailed(false);
    const output = document.createElement('canvas');
    void renderPhoto(output, { id: chosenPhotoId, variant:source==='family'?'flowerMarket':undefined, exposure, blur: source === 'night' ? blur : 0, strokes: source === 'night' ? strokes : [] })
      .then(() => {
        if (!active) return;
        canvas.width = output.width;
        canvas.height = output.height;
        canvas.getContext('2d')?.drawImage(output, 0, 0);
        setReady(true);
        const key = source === 'night' ? 'c8.photo.nightOpened' : 'c8.photo.modernOpened';
        const latest = ctxRef.current;
        if (!latest.has(key)) {
          recordPlayerAction(latest, 'c8.photo.opened', `打开 ${sourcePath}。`, sourcePath, { [key]: true });
        }
      })
      .catch(() => { if (active) { setReady(false); setFailed(true); } });
    return () => { active = false; };
  }, [editorOpen, copyOpen, chosenPhotoId, exposure, blur, strokes, source, sourcePath]);

  const setSourceAndOpen = (next: EditableSource) => {
    if (dirty) { setNotice('有尚未保存的图像调整。请先保存或放弃更改。'); return; }
    if (next === 'night' && !recoveredAvailable) return;
    setSource(next);
    setNotice('');
    setCompare(false);
    setExposure(0);
    setBlur(0);
    setStrokes([]);
    setFileName(next === 'family' ? '春天_花市_亮一点.jpg' : '2011-05_社团夜拍_背景虚化版.jpg');
    setEditorOpen(true);
    setCopyOpen(null);
    setReady(false);
  };

  const saveDraft = (ev:number, strength:number, name=fileName) => {
    ctx.act({set:{'c8.photo.draft':source,'c8.photo.draftExposure':ev,'c8.photo.draftBlur':strength,'c8.photo.draftName':name,'c8.photo.strokes':JSON.stringify(strokes)}});
  };
  const discardDraft = {'c8.photo.draft':null,'c8.photo.closePrompt':false,'c8.photo.draftExposure':null,'c8.photo.draftBlur':null,'c8.photo.draftName':null,'c8.photo.strokes':'[]'};
  const changeExposure = (value: number) => {
    setExposure(value);
    setDirty(true);
    saveDraft(value,blur);
  };
  const changeBlur = (value: number) => {
    setBlur(value);
    setDirty(true);
    saveDraft(exposure,value);
  };

  const finishStroke = (nextPoints?: readonly { x: number; y: number }[]) => {
    const stroke = activeStroke.current;
    if (!stroke) return;
    const points = nextPoints ?? stroke.points;
    activeStroke.current = undefined;
    if (!points.length) return;
    const updated = [...strokes, { ...stroke, points }];
    setStrokes(updated);
    setDirty(true);
    recordPlayerAction(ctx, 'c8.photo.mask-brushed', `在背景虚化选区中手动${stroke.mode === 'add' ? '补回前景' : '移除误选'}一笔；画笔直径约 ${Math.round(stroke.radius * 1600)} px。`, sourcePath, {
      'c8.photo.draft':source,'c8.photo.draftExposure':exposure,'c8.photo.draftBlur':blur,'c8.photo.draftName':fileName,'c8.photo.strokes': JSON.stringify(updated),
    });
  };

  const beginBrush = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!editorOpen || source !== 'night' || blur <= 0 || !ready || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    activeStroke.current = { mode: brushMode, radius: brushRadius, points: [pointFromPointer(event)] };
  };
  const moveBrush = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const current = activeStroke.current;
    if (!current) return;
    activeStroke.current = { ...current, points: [...current.points, pointFromPointer(event)] };
  };
  const endBrush = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const current = activeStroke.current;
    if (!current) return;
    finishStroke([...current.points, pointFromPointer(event)]);
  };

  const restoreOriginal = () => {
    setExposure(0);
    setBlur(0);
    setStrokes([]);
    setDirty(false);
    recordPlayerAction(ctx, 'c8.photo.adjustment-reset', '将照片预览恢复到当前本机源文件；未覆盖原图。', sourcePath, {
      ...discardDraft,
    });
  };

  const leaveEditor = () => {
    if (dirty) { setDiscardDialog(true); return; }
    setEditorOpen(false);
    setReady(false);
  };

  const setSavedCopies = (next: SavedCopy[], name: string, path: string) => {
    recordPlayerAction(ctx, 'c8.photo.copy-saved', `保存照片副本 ${name}（${next.at(-1)?.sizeBytes.toLocaleString('zh-CN')} 字节 JPEG 图像）。`, path, {
      ...discardDraft,
      'c8.photo.savedCopies': JSON.stringify(next),
      'c8.photo.savedName': name,
      'c8.photo.copyCreated': true,
      'c8.photo.savedPath': path,
      'c8.photo.savedExposure': exposure,
      'c8.photo.savedBlur': blur,
      'c8.photo.savedStrokes': JSON.stringify(strokes),
      'c8.photo.savedAt': storyStamp(ctx.state),
      'c8.photo.deletedFiles': deletedNames.filter(file => file !== name),
      'c8.photo.files': [...new Set([...getFactList(ctx.state.facts, 'c8.photo.files'), name])],
    });
    setDirty(false);
    setNotice(`已保存到 ${path}`);
  };

  const commitSave = () => {
    if (!ready || !canvasRef.current) return;
    const name = fileName.trim().replace(/[\\/:*?"<>|]/g, '_');
    if (!name) { setNotice('请输入文件名。'); return; }
    const data = canvasRef.current.toDataURL('image/jpeg', 0.9);
    const sizeBytes = atob(data.split(',')[1]).length;
    const path = `${sourcePath.replace(/[\\/][^\\/]+$/, '')}\\${name}`;
    const row: SavedCopy = { name, path, data, source, exposure, blur, strokes, sizeBytes, savedAt: storyStamp(ctx.state) };
    const next = [...copies.filter((copy) => copy.name !== name), row];
    if (source === 'night' && name === '2011-05_社团夜拍_硬盘版.jpg') {
      const actionSet = {
        ...discardDraft,
        'c8.photo.recoveredData': data,
        'c8.photo.recoveredOverwritten': true,
        'c8.photo.recoveredExposure': exposure,
        'c8.photo.recoveredBlur': blur,
        'c8.photo.recoveredStrokes': JSON.stringify(strokes),
        'c8.photo.savedCopies': JSON.stringify(copies.filter((copy) => copy.name !== name)),
        'c8.photo.savedName': name,
        'c8.photo.savedPath': path,
        'c8.photo.recoveredSavedAt': row.savedAt,
        'c8.photo.savedAt': row.savedAt,
      };
      recordPlayerAction(ctx, 'c8.photo.local-source-overwritten', `确认覆盖本机抢救副本 ${name}；源文件现在是本次实际保存的图像像素。`, path, actionSet);
      setDirty(false);
      setEditorOpen(false);
      setCopyOpen(row);
      setNotice('本机抢救副本已替换；原始外接盘无介质。');
      setOverwriteName('');
      return;
    }
    setSavedCopies(next, name, path);
    setOverwriteName('');
  };

  const saveCopy = () => {
    const name = fileName.trim().replace(/[\\/:*?"<>|]/g, '_');
    if (!/^.+\.jpe?g$/i.test(name)) { setNotice('请输入 JPEG 文件名，扩展名为 .jpg 或 .jpeg。'); return; }
    if (source === 'family' && ['2011-05_社团夜拍_硬盘版.jpg','春天_花市.jpg'].includes(name)) { setNotice('请使用新名称保存花市照片的副本。'); return; }
    const exists = copies.some((copy) => copy.name === name)
      || (source === 'night' && name === '2011-05_社团夜拍_硬盘版.jpg');
    if (exists) { setOverwriteName(name); return; }
    commitSave();
  };

  const removeCopy = (name: string) => {
    if (copyOpen?.source==='original' && name===ADJUSTED_FILENAME) {
      recordPlayerAction(ctx,'c9.photo.exposure-deleted',`将 ${name} 移入回收站。`,ADJUSTED_PATH,{
        'c9.photo.editedData':null,'c9.photo.editedEV':null,'c9.photo.editedAt':null,'c9.photo.editedBytes':null,
        'c7.bin':[...new Set([...ctx.list('c7.bin'),name])],
      });
    } else if (name === '2011-05_社团夜拍_硬盘版.jpg' && recoveredAvailable) {
      const bin = [...new Set([...getFactList(ctx.state.facts, 'c7.bin'), name])];
      recordPlayerAction(ctx, 'c8.photo.recovered-deleted', `删除本机抢救文件 ${name}；原外接盘当前无介质。`, `C:\\Users\\陈默\\Pictures\\照片待整理\\${name}`, {
        'c8.photo.recoveredDeleted': true,
        'c8.photo.recoveredData': '',
        'c8.photo.nightOpened': false,
        'c7.bin': bin,
      });
    } else {
      const next = copies.filter((copy) => copy.name !== name);
      recordPlayerAction(ctx, 'c8.photo.copy-deleted', `删除本机照片副本 ${name}。`, copies.find(copy => copy.name === name)?.path ?? name, {
        'c8.photo.savedCopies': JSON.stringify(next),
        'c8.photo.files': getFactList(ctx.state.facts, 'c8.photo.files').filter((file) => file !== name),
        'c8.photo.deletedFiles': [...new Set([...deletedNames, name])],
        'c8.photo.copyCreated': next.length > 0,
        'c7.bin': [...new Set([...getFactList(ctx.state.facts, 'c7.bin'), name])],
      });
    }
    setDeleteName('');
    if (copyOpen?.name === name) setCopyOpen(null);
  };

  const strokePath = (stroke: PhotoStroke) => stroke.points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const savedOpened = copyOpen?.data;

  return (
    <main className="sy-old" data-sy-old="photo-studio">
      {!editorOpen && <header className="sy-old-header"><div className="sy-old-heading"><h1>照片</h1><p>图片　›　近年　/　照片待整理</p></div><span className="sy-old-small">C: 本机照片</span></header>}
      {!editorOpen && !copyOpen && <section className="sy-old-card">
        <h2>照片库</h2>
        {adjusted && <div className="sy-old-row"><div className="sy-old-row-main"><strong>{ADJUSTED_FILENAME}</strong><span className="sy-old-meta" style={{display:'block'}}>{ADJUSTED_PATH}　·　{ctx.num('c9.photo.editedBytes').toLocaleString('zh-CN')} 字节　·　{ctx.str('c9.photo.editedAt')}</span></div>
          <button type="button" data-testid="sy-old-open-exposure" onClick={()=>setCopyOpen({name:ADJUSTED_FILENAME,path:ADJUSTED_PATH,data:adjusted,source:'original',exposure:ctx.num('c9.photo.editedEV'),blur:0,strokes:[],sizeBytes:ctx.num('c9.photo.editedBytes'),savedAt:ctx.str('c9.photo.editedAt')})}>打开</button></div>}
        <div className="sy-old-row" data-testid="sy-old-photo-family-row"><div className="sy-old-row-main"><strong>春天_花市.jpg</strong><span className="sy-old-meta" style={{ display: 'block' }}>图片　›　近年　·　花市</span></div><button type="button" data-testid="sy-old-open-modern-photo" onClick={() => setSourceAndOpen('family')}>打开</button></div>
        {recoveredAvailable && <div className="sy-old-row" data-testid="sy-old-photo-recovered-row"><div className="sy-old-row-main"><strong>2011-05_社团夜拍_硬盘版.jpg</strong><span className="sy-old-meta" style={{ display: 'block' }}>C:\Users\陈默\Pictures\照片待整理　·　拍摄于 2011 年 5 月　·　今天另存</span></div><button type="button" data-testid="sy-old-open-recovered-photo" onClick={() => {
          if (recoveredData) { setCopyOpen({ name: '2011-05_社团夜拍_硬盘版.jpg', path: 'C:\\Users\\陈默\\Pictures\\照片待整理\\2011-05_社团夜拍_硬盘版.jpg', data: recoveredData, source: 'night', exposure: ctx.num('c8.photo.recoveredExposure'), blur: ctx.num('c8.photo.recoveredBlur'), strokes: readStrokes(ctx.str('c8.photo.recoveredStrokes')), sizeBytes: atob(recoveredData.split(',')[1]).length, savedAt: ctx.str('c8.photo.recoveredSavedAt') }); }
          else setSourceAndOpen('night');
        }}>打开</button><button type="button" onClick={() => setDeleteName('2011-05_社团夜拍_硬盘版.jpg')}>删除</button></div>}
        {copies.filter((copy) => !deletedNames.includes(copy.name)).map((copy) => <div className="sy-old-row" key={copy.name} data-testid={`sy-old-photo-copy-${encodeURIComponent(copy.name)}`}>
          <div className="sy-old-row-main"><strong>{copy.name}</strong><span className="sy-old-meta" style={{ display: 'block' }}>{copy.path}　·　{copy.sizeBytes.toLocaleString('zh-CN')} 字节　·　{copy.savedAt}</span></div>
          <button type="button" onClick={() => setCopyOpen(copy)}>打开</button><button type="button" onClick={() => setDeleteName(copy.name)}>删除</button>
        </div>)}
        {!recoveredAvailable && !copies.length && <p className="sy-old-small" style={{ marginTop: 8 }}>照片待整理　·　此文件夹为空</p>}
        {notice && <p className="sy-old-status" role="status">{notice}</p>}
      </section>}

      {editorOpen && !copyOpen && <section className="sy-old-card sy-old-photo-edit-page">
        <div className="sy-old-header"><div className="sy-old-heading"><h2>{source === 'family' ? '春天_花市.jpg' : '2011-05_社团夜拍_硬盘版.jpg'}</h2><p>{sourcePath}</p></div><span className="sy-old-small">{dirty ? '有未保存调整' : '未修改源文件'}</span></div>
        <div className="sy-old-photo-stage sy-old-photo-editor" data-testid="sy-old-photo-stage">
          {failed ? <div className="sy-old-empty" role="alert">无法打开此照片。</div> : <>
            {compare && <Photo id={chosenPhotoId} variant={source==='family'?'flowerMarket':undefined} alt="调整前" />}
            <canvas ref={canvasRef} style={{display: compare?'none':'block'}} className="sy-old-edit-canvas" role="img" aria-label={source === 'family' ? '花市家庭照片' : '本机夜拍照片'} data-testid="sy-old-edit-canvas"
              onPointerDown={beginBrush} onPointerMove={moveBrush} onPointerUp={endBrush} onPointerCancel={endBrush}/>
            {!compare && source === 'night' && blur > 0 && <svg className="sy-old-brush-overlay" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">{strokes.map((stroke, index) => <path key={index} d={strokePath(stroke)} fill="none" stroke={stroke.mode === 'add' ? '#73c89b' : '#e3a56b'} strokeWidth={stroke.radius * 2}/>)}</svg>}
          </>}
        </div>
        <div className="sy-old-photo-controls">
          <label>曝光　{exposure.toFixed(1)} EV <input type="range" min="0" max="5" step="0.1" value={exposure} disabled={failed || compare} data-testid="sy-old-photo-exposure" onChange={(event) => changeExposure(Number(event.currentTarget.value))}/></label>
          <button type="button" aria-pressed={compare} onClick={()=>setCompare(!compare)}>{compare?'返回预览':'查看原图'}</button>
          {source === 'night' && <>
            <label>背景虚化　{blur}% <input type="range" min="0" max="100" step="1" value={blur} disabled={failed || compare} data-testid="sy-old-photo-blur" onChange={(event) => changeBlur(Number(event.currentTarget.value))}/></label>
            <div className="sy-old-toolbar"><span>人物选区（可修正自动蒙版）</span><button type="button" aria-pressed={brushMode === 'add'} onClick={() => setBrushMode('add')}>补回前景</button><button type="button" aria-pressed={brushMode === 'remove'} onClick={() => setBrushMode('remove')}>移除误选</button>
              <label>笔刷直径　{brushPixels} px <input type="range" min="16" max="180" step="4" value={brushPixels} onChange={(event) => setBrushPixels(Number(event.currentTarget.value))}/></label></div>
            <p className="sy-old-small">自动识别人像　·　拖动画笔修正人物选区</p>
          </>}
        </div>
        <div className="sy-old-row"><label className="sy-old-row-main">保存为文件名 <input value={fileName} data-testid="sy-old-photo-save-name" onChange={(event) => {setFileName(event.currentTarget.value);if(dirty)saveDraft(exposure,blur,event.currentTarget.value);}}/></label>
          <button type="button" className="sy-old-primary" disabled={!ready || !dirty} data-testid="sy-old-photo-save-copy" onClick={saveCopy}>保存为副本</button>
          <button type="button" data-testid="sy-old-photo-reset" disabled={!dirty} onClick={restoreOriginal}>重置</button>
          <button type="button" data-testid="sy-old-photo-close" onClick={leaveEditor}>关闭照片</button>
        </div>
        {notice && <p className="sy-old-status" role="status">{notice}</p>}
      </section>}

      {copyOpen && <section className="sy-old-card" data-testid="sy-old-photo-saved-viewer">
        <div className="sy-old-header"><div className="sy-old-heading"><h2>{copyOpen.name}</h2><p>{copyOpen.path}</p></div><span className="sy-old-small">JPEG　·　{copyOpen.sizeBytes.toLocaleString('zh-CN')} 字节</span></div>
        <div className="sy-old-photo-stage"><img src={savedOpened} alt={copyOpen.name}/></div>
        <p className="sy-old-small">来源：{copyOpen.source === 'original' ? '方晴的 SD 卡原片' : copyOpen.source === 'night' ? 'C 盘中的本机抢救副本' : 'C 盘中的现代家庭照片'}；保存时曝光 {copyOpen.exposure.toFixed(1)} EV，背景虚化 {copyOpen.blur}%。</p>
        <div className="sy-old-toolbar"><button type="button" onClick={() => { setCopyOpen(null); setNotice(''); }}>关闭</button><button type="button" onClick={() => setDeleteName(copyOpen.name)}>删除本机副本</button></div>
      </section>}

      {(discardDialog || closePrompt) && <div className="sy-old-modal-backdrop" role="presentation"><section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-photo-discard-title">
        <h2 id="sy-old-photo-discard-title">放弃未保存的照片调整？</h2><p>源图不变；此次调整不会成为文件。</p>
        <div className="sy-old-modal-actions"><button type="button" onClick={() => {setDiscardDialog(false);ctx.act({set:{'c8.photo.closePrompt':false}});}}>继续编辑</button><button type="button" className="sy-old-primary" onClick={() => {
          ctx.act({set:discardDraft,...(closePrompt?{close:'photo-studio'}:{})});setDiscardDialog(false);setEditorOpen(false);setDirty(false);setExposure(0);setBlur(0);setStrokes([]);
        }}>放弃调整</button></div>
      </section></div>}

      {overwriteName && <div className="sy-old-modal-backdrop" role="presentation"><section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-photo-overwrite-title">
        <h2 id="sy-old-photo-overwrite-title">覆盖 {overwriteName}？</h2><p>目标文件夹已包含同名文件。替换后将无法撤销。</p>
        <div className="sy-old-modal-actions"><button type="button" onClick={() => setOverwriteName('')}>取消</button><button type="button" className="sy-old-primary" onClick={commitSave}>确认覆盖</button></div>
      </section></div>}

      {deleteName && <div className="sy-old-modal-backdrop" role="presentation"><section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-photo-delete-title">
        <h2 id="sy-old-photo-delete-title">删除 {deleteName}？</h2><p>将此文件移到回收站。</p>
        <div className="sy-old-modal-actions"><button type="button" onClick={() => setDeleteName('')}>取消</button><button type="button" className="sy-old-primary" onClick={() => removeCopy(deleteName)}>删除文件</button></div>
      </section></div>}

    </main>
  );
}
