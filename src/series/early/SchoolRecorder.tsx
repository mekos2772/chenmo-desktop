import { useEffect, useState } from 'react';
import { SoundRecorder } from '../../apps/SoundRecorder';
import type { AppSpec, Context } from '../core/types';
import { Folder } from '../ui/Folder';
import { copies, copyName, current, draft, extras, extraRecordings, loadRecording, openRecording, pending, player, recordingName, recordings, recordingSource, settleRecording } from './recordings';
import './early.css';

function StudyFolder({ ctx }: {ctx: Context}) {
  const { act, paused } = ctx;
  const loaded = ctx.has(extras);
  useEffect(() => {
    if (loaded || paused) return;
    const ids = ctx.state.events.flatMap(e => e.chapter === 1 && e.type === 'audio.saved_as' && e.target ? [e.target] : []);
    if (!ids.length) return;
    let alive = true;
    void extraRecordings(ids).then(set => { if (alive) act({ set }); }).catch(() => {});
    return () => { alive = false; };
  }, [act, ctx.state.events, loaded, paused]);

  return <Folder ctx={ctx} path={ctx.str('c2.studyName', '高考复习')} files={recordings(ctx).map(id => ({
    id, icon: 'music', name: recordingName(ctx, id), readOnly: !ctx.list(copies).includes(id),
    onOpen: () => ctx.act(openRecording(ctx, id)),
  }))}/>;
}

function SchoolRecorder({ ctx }: { ctx: Context }) {
  // The window is keyed by the selected file and saved revision. Only rebuild
  // its WAV on open or resume, never on an unrelated chat or clock tick.
  const [initial] = useState(() => recordingSource(ctx));
  const [loaded, setLoaded] = useState<Awaited<ReturnType<typeof loadRecording>>>();
  const [failure, setFailure] = useState('');
  const [name, setName] = useState<string>();
  const [warning, setWarning] = useState('');
  const id = ctx.str(current), confirm = ctx.str(pending), naming = name !== undefined;
  const dirty = ctx.list(draft).length > 0;

  useEffect(() => {
    const request = new AbortController();
    void loadRecording(initial, request.signal).then(result => {
      if (!request.signal.aborted) setLoaded(result);
    }).catch(error => {
      if (!request.signal.aborted) setFailure(error instanceof Error ? error.message : '无法读取录音文件。');
    });
    return () => request.abort();
  }, [initial]);

  const cancel = () => {
    setName(undefined);
    setWarning('');
    if (confirm) ctx.act({ set: { [pending]: null } });
  };
  const saveAs = () => {
    const text = name?.trim();
    if (!text || !text.replace(/\.wav$/i, '') || /[\\/:*?"<>|]|\.$/.test(text) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(text)) {
      setWarning('请输入有效的文件名。');
      return;
    }
    const wav = /\.wav$/i.test(text) ? text : `${text}.wav`;
    if (recordings(ctx).some(key => recordingName(ctx, key).toLowerCase() === wav.toLowerCase())) {
      setWarning('已存在同名文件，请另选文件名。');
      return;
    }
    ctx.act(settleRecording(ctx, true, wav));
  };

  return <div className="e2-recorder" onKeyDown={e => {
    if (e.nativeEvent.isComposing || (!naming && !confirm)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') e.preventDefault();
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
  }}>
    <div inert={naming || !!confirm}>{loaded ? <SoundRecorder fileName={recordingName(ctx, id)}
      original={loaded.original} edited={loaded.edited} dirty={dirty} audioSubtitlesEnabled={ctx.state.captions}
      subtitles={dirty ? undefined : loaded.subtitles} onOpen={() => ctx.open('c2.study')}
      onChange={(_audio, operation, at) => {
        const edits = ctx.list(draft);
        ctx.act({ set: { [draft]: operation === 'undo' ? edits.slice(0, -1) : [...edits, `${operation}:${at}`] } });
      }}
      onSave={() => ctx.act(settleRecording(ctx, true))} onSaveAs={() => setName(copyName(ctx, id))}
      onPlayback={() => ctx.act({ log: 'audio.played', target: id, detail: recordingName(ctx, id) })}/>
      : <p role="status">{failure || '正在打开录音…'}</p>}</div>
    {(naming || confirm) && <div className="e2-layer"><section className="e2-dialog" role="dialog" aria-label={naming ? '另存为' : '保存更改'}>
      <header>{naming ? '另存为' : '录音机'}</header>
      {naming ? <form className="e2-body" onSubmit={e => { e.preventDefault(); saveAs(); }}>
        <p>保存到　{ctx.str('c2.studyName', '高考复习')}</p>
        <label>文件名　<input aria-label="文件名" autoFocus maxLength={80} value={name} onFocus={e => e.target.select()} onChange={e => { setName(e.target.value); setWarning(''); }}/></label>
        <footer><span role="alert">{warning}</span><button type="submit">保存</button><button type="button" onClick={cancel}>取消</button></footer>
      </form> : <div className="e2-body"><p>要保存对“{ctx.list(copies).includes(id) ? recordingName(ctx, id) : copyName(ctx, id)}”的更改吗？</p>
        <footer><button autoFocus onClick={() => ctx.act(settleRecording(ctx, true))}>是(Y)</button><button onClick={() => ctx.act(settleRecording(ctx, false))}>否(N)</button><button onClick={cancel}>取消</button></footer>
      </div>}
    </section></div>}
  </div>;
}

export function recordingApps(ctx: Context): AppSpec[] {
  const id = ctx.str(current), dirty = ctx.list(draft).length > 0;
  const copy = ctx.list(copies).includes(id);
  const title = dirty && !copy ? copyName(ctx, id) : recordingName(ctx, id);
  return [
    { id: 'c2.study', title: ctx.str('c2.studyName', '高考复习'), icon: 'folder', hidden: true, render: () => <StudyFolder ctx={ctx}/> },
    { id: player, title: `${title}${dirty ? ' *' : copy ? '' : ' (只读)'} - 录音机`, icon: 'music', hidden: true, fixed: true,
      box: { width: 400, height: 220 }, render: () => <SchoolRecorder ctx={ctx} key={`${id}-${ctx.num(`c2.audio.${id}.revision`)}`}/>,
      onClose: () => {
        if (!dirty) return;
        ctx.act({ set: { [pending]: 'close' }, focus: player });
        return false;
      } },
  ];
}
