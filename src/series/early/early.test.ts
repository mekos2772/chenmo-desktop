import { describe, expect, it } from 'vitest';
import type { Effect, Episode, StoryState } from '../core/types';
import { createRuntime } from '../core/runtime';
import { advanceClock, applyEffect, emptyStory, type Environment } from '../core/story';
import { c2chat, cancelReceive, catalogue, day, defaultReceive, help, interruptAnomaly, may, messageDraft, morning, qing, receivePhotos, sources, yong } from './story';
import { askForPhoto, cancelSend, canEndCollege, fullName, mealEffect, schoolTalk, sendFile, smallName } from './talk';
import { lunchId, lunchName, openLunch } from './story';
import { backupBusy, backupKeys as k, beginTransfer, cancelBackup, createDirectory, CRASH_MS, decideConflict, DUMP_MS, REBOOT_MS, startBackup, storedPhotos, transferReady, type BackupPhoto } from './backup';
import { aeroKeys as a, album, albumFits, albumName, canReadPhoto, comparePhoto, editAlbum, insertPhoto, nightFile, requestAlbumClose, settleAlbum, stopViewer, unsavedAlbum, viewerId, viewerOperation, wordId } from './yearbook';

const env: Environment = { era: 'xp', apps: () => [wordId, viewerId,c2chat].map(id => ({ id, title: id, icon: 'file', render: () => null })) };
const photos: BackupPhoto[] = [
  { id: 'small', name: 'DSC005.jpg', path: '群相册', photo: 'class', date: '2008-06-08', bytes: 53022, pixels: [480, 320], kind: 'album' },
  { id: 'large', name: 'DSC005.jpg', path: '相机卡', photo: 'class', date: '2008-06-07', bytes: 3954201, pixels: [3072, 2048], kind: 'camera' },
  { id: 'campus', name: '校园.jpg', path: '相机卡', photo: 'campus', date: '2008-06-07', bytes: 2438700, pixels: [3072, 2048], kind: 'camera' },
];
const act = (s: StoryState, effect?: Effect) => {
  if (!effect) throw new Error('Expected action to be possible');
  return applyEffect(s, effect, env);
};
const tick = (s: StoryState, ms = 55000) => advanceClock(s, ms, env);
function drive(finish = true) {
  let s = act(emptyStory('copy'), { volume: { connected: true, label: '相簿', files: ['保留.txt'] },
    at: finish ? '2008-06-09T03:08:00+08:00' : '2008-06-09T02:38:00+08:00' });
  s = act(s, createDirectory(s, '相片 2008'));
  return s;
}
function begin(s: StoryState, ...selection: string[]) { return act(s, startBackup(s, photos, selection, true)); }

describe('XP removable volume', () => {
  it('keeps an early twelve-photo backup and only transfers while actually writing a later file',()=>{
    let s=act(drive(false),{set:{'c2.extracted':true,'c2.agreement':'accepted'}});
    const originals=sources(s);
    s=tick(act(s,startBackup(s,catalogue(s),originals)));
    expect(storedPhotos(s,catalogue(s))).toHaveLength(12);
    expect(openLunch(s)).toBeUndefined();
    s=act(s,{at:day('03:08'),volume:{connected:false},set:{'c2.lunchOffered':true}});
    expect(schoolTalk(context(s),yong)[0].text).toBe('我这边拷完了，九点见。');
    expect(sources(s)).not.toContain(lunchId);
    expect(openLunch({...s,online:false})).toBeUndefined();
    s=act(s,openLunch(s));
    expect(sources(s)).toContain(lunchId);
    expect(s.facts[k.selection]).toEqual([lunchId]);
    expect(s.volume.files).not.toContain(lunchName);
    expect(beginTransfer(s)).toBeUndefined();
    const runtime=createRuntime(s,trialEpisode,{sound:()=>{},request:()=>{}},false);
    runtime.context().connectDrive();runtime.context().connectDrive();
    s=runtime.current();
    expect(s.events.filter(e=>e.type==='drive.connect')).toHaveLength(1);
    s=tick(act(s,startBackup(s,catalogue(s),[lunchId],true)));
    expect(transferReady(s)).toBe(true);
    const reboot=tick(act(s,beginTransfer(s)));
    expect(reboot.volume.anchor).toBe('disk');
    expect(reboot.facts[k.failed]).toEqual([lunchId]);
    expect(reboot.facts[k.saved]).toEqual(originals);
    expect(beginTransfer(reboot)).toBeUndefined();
  });
  it('keeps the smaller version when replacement is cancelled, then writes only the chosen equivalent', () => {
    let s = tick(begin(drive(false), 'small'));
    expect(s.facts[k.folder]).toEqual('相片 2008');
    s = begin(s, 'large');
    expect(s.facts[k.phase]).toBe('conflict');
    expect(tick(s).queue).toHaveLength(0);
    s = act(s, decideConflict(s, photos, 'replace'));
    s = tick(act(tick(s, 400), cancelBackup(s)));
    expect(storedPhotos(s, photos)).toEqual([photos[0]]);
    s = begin(s, 'large');
    s = tick(act(s, decideConflict(s, photos, 'replace')));
    expect(storedPhotos(s, photos)).toEqual([photos[1]]);
    expect(s.volume.files).toEqual(['保留.txt', 'DSC005.jpg']);
    expect(transferReady(s)).toBe(false);
  });
  it('skips an existing file, cancels another, and does not manufacture a transfer', () => {
    let s = act(tick(begin(drive(false), 'small')), { at:'2008-06-09T03:08:00+08:00' });
    s = begin(s, 'large', 'campus');
    s = act(s, decideConflict(s, photos, 'skip'));
    expect(s.facts[k.skipped]).toEqual(['large']);
    s = tick(act(s, cancelBackup(s)));
    expect(s.facts[k.failed]).toEqual(['campus']);
    expect(s.volume.files).toEqual(['保留.txt', 'DSC005.jpg']);
    s = begin(s, 'large');
    s = act(s, decideConflict(s, photos, 'skip'));
    expect(backupBusy(s)).toBe(false);
    expect(beginTransfer(s)).toBeUndefined();
  });
  it('keeps completed writes across pause, removal, failure, and a mid-copy abort', () => {
    let s = tick(begin(drive(), 'large', 'campus'), 12800);
    expect(s.facts[k.written]).toEqual(['large']);
    expect(s.facts[k.pending]).toEqual(['campus']);
    s = structuredClone(s);
    expect(tick(act(s, cancelBackup(s, true))).volume).toMatchObject({ connected: false, files: ['保留.txt', 'DSC005.jpg'] });
    expect(tick(act(s, cancelBackup(s))).volume).toMatchObject({ connected: true, files: ['保留.txt', 'DSC005.jpg'] });
    const tiny = tick(begin(act(drive(), { set: { [k.available]: 90000 } }), 'small', 'campus'));
    expect(tiny.facts[k.phase]).toBe('full');
    expect(tiny.facts[k.failed]).toEqual(['campus']);
    expect(tiny.facts[k.written]).toEqual(['small']);
  });
  it('requires a final active write and explicit consent, and can abort until the first blue frame', () => {
    expect(beginTransfer(tick(begin(drive(false), 'large'), 1600))).toBeUndefined();
    const writing = begin(drive(), 'campus');
    expect(beginTransfer(writing)).toBeDefined();
    const halfway = tick(writing, 6600);
    expect(transferReady(halfway)).toBe(true);
    const leftOvernight = tick(halfway, 1000 * 3600 * 6);
    expect(transferReady(leftOvernight)).toBe(true);
    expect(leftOvernight.volume.anchor).toBe('none');
    expect(leftOvernight.queue).toEqual([]);
    const fault = act(halfway, beginTransfer(halfway));
    const lastFrame = tick(fault, CRASH_MS - 1);
    expect(tick(act(lastFrame, cancelBackup(lastFrame))).volume.anchor).toBe('none');
    expect(tick(act(lastFrame, cancelBackup(lastFrame, true))).volume.anchor).toBe('none');
    const blue = tick(lastFrame, 1);
    expect(blue.at).toBe('2008-06-09T03:11:00+08:00');
    expect(blue.facts[k.phase]).toBe('blue');
    expect(cancelBackup(blue)).toBeUndefined();
    const restarted = tick(structuredClone(blue), DUMP_MS + REBOOT_MS);
    expect(restarted.facts[k.phase]).toBe('interrupted');
    expect(restarted.volume.files).toEqual(['保留.txt']);
    expect(restarted.events.filter(e => e.type === 'xp.transfer')).toHaveLength(1);
    expect(startBackup(restarted, photos, ['small'])).toBeUndefined();
  });
});

describe('XP drafts and morning continuity',()=>{
  const after=(text:string,open=true)=>act(drive(),{commit:'transfer',set:{'c2.contact':yong},open:open?c2chat:undefined,draft:{thread:yong,text}});
  it('respects deleted CH1 files and requires a received, extracted archive or a manual album retrieval',()=>{
    let s=emptyStory('source',{'c1.classAvailable':false,'c1.classroomAvailable':false});
    expect(sources(s)).toEqual([]);
    s=act(s,receivePhotos(s,defaultReceive));
    s=tick(act(s,cancelReceive(s)));
    expect(sources(s)).toEqual([]);
    s=tick(act(s,receivePhotos(s,defaultReceive)));
    expect(sources(s)).toEqual([]);
    s=act(s,{set:{'c2.extracted':true}});
    expect(sources(s)).toHaveLength(12);
    expect(sources(s)).not.toContain('c1.class');
    s=act(s,{set:{'c2.albumRetrieved':true}});
    expect(sources(s)).toHaveLength(14);
    const same=catalogue(s).filter(p=>p.name==='DSC_0607.JPG');
    expect(same.map(p=>p.pixels)).toEqual([[480,320],[3072,2048]]);
  });
  it('keeps a sent request and credits the later draft edit and only its send to the anomaly',()=>{
    const s=act(after('还没吃饭'),{message:{thread:yong,from:'陈默',text:help},set:{'c2.help.sent':help}});
    const result=tick(act(s,messageDraft(s)));
    expect(result.facts['c2.draft_removed']).toBe('还没吃饭');
    expect(result.threads[yong].messages.slice(0,2).map(m=>[m.text,m.actor])).toEqual([[help,'player'],['没事了','anomaly']]);
    expect(result.events.find(e=>e.type==='draft.removed')).toMatchObject({actor:'anomaly',detail:'还没吃饭'});
    expect(result.events.filter(e=>e.type==='message.sent')).toHaveLength(2);
  });
  it('creates no phantom conversation after closing QQ or stopping a partial edit',()=>{
    const closed=after(help,false);
    expect(tick(act(closed,messageDraft(closed))).threads[yong]).toMatchObject({draft:help,messages:[]});
    const opened=after('再等等');
    let s=tick(act(opened,messageDraft(opened)),520);
    s=tick(act(s,{...interruptAnomaly(s,'closed'),close:c2chat}));
    expect(s.facts['c2.draft_removed']).toBe('等');
    expect(s.facts['c2.draft_removal']).toBe('interrupted');
    expect(s.threads[yong]).toMatchObject({draft:'再等',messages:[]});
  });
  it('does not send after a disconnect and does not fabricate erasures for an empty draft',()=>{
    const initial=after('');
    const dropped=act(tick(act(initial,messageDraft(initial)),900),{online:false});
    const s=tick(act(dropped,{online:true}));
    expect(s.threads[yong]).toMatchObject({draft:'没事了',messages:[]});
    expect(s.events.some(e=>e.type==='draft.removed')).toBe(false);
    expect(s.facts['c2.anomaly.result']).toBe('offline');
  });
  it.each(['accepted','canceled','unanswered'])('bases the 09:27 messages on the actual agreement (%s)',agreement=>{
    const s=act(after('九点见'),{set:{'c2.agreement':agreement}});
    const next=act(s,morning(s));
    expect(next.at).toBe(day('09:27'));
    expect(next.facts['c2.missedMeeting']).toBe(agreement==='accepted');
    expect(next.threads[yong].messages.some(m=>m.at===day('09:02'))).toBe(agreement==='accepted');
    expect(next.threads[yong].messages.some(m=>m.text.includes('路过车棚'))).toBe(agreement==='canceled');
    expect(next.threads[yong].messages.some(m=>m.text.includes('你没回'))).toBe(agreement==='unanswered');
  });
});

const win7 = () => act({ ...drive(), chapter: 3,at:may('19:42') }, { open: [wordId, viewerId], volume: { files: [nightFile] } });
const trialEpisode:Episode={chapter:3,era:'win7',title:'',at:may('19:42'),intro:'',start:()=>({}),desktop:()=>({apps:[]})};
const context=(s:StoryState)=>createRuntime(s,trialEpisode,{sound:()=>{},request:()=>{}},false).context();
describe('Aero and embedded pictures', () => {
  it('does not skip the session after a blank save or an early shutdown',()=>{
    let s=win7();expect(canEndCollege(s)).toBe(false);
    s=act(s,settleAlbum(s,'save'));expect(canEndCollege(s)).toBe(false);
    expect(canEndCollege(act(s,{set:{'c3.viewer.checked':true}}))).toBe(true);
    const editing=act(s,insertPhoto('night','insert'));
    expect(canEndCollege(editing)).toBe(false);
    expect(canEndCollege(editing,true)).toBe(true);
    expect(canEndCollege(act(editing,settleAlbum(editing,'save')))).toBe(true);
  });
  it('sends only the saved image layout and does not mark canceled files as delivered',()=>{
    let s=win7();
    const transfer=act(s,sendFile(context(s),'full'));
    expect(transfer.facts['c3.sending']).toBe(fullName);
    expect(tick(transfer).threads[qing].messages.at(-1)?.text).toContain('原图传过来了');
    expect(tick(act(transfer,cancelSend)).threads[qing]).toBeUndefined();
    s=tick(act(s,sendFile(context(s),'photo')));
    expect(tick(act(s,sendFile(context(s),'full'))).threads[qing].messages.at(-1)?.text).toContain('这回清楚了');
    expect(s.facts['c3.sent.name']).toBe(smallName);
    s=act(s,settleAlbum(s,'save'));
    s=act(s,insertPhoto('night','paste'));
    s=tick(act(s,sendFile(context(s),'document')));
    expect(s.threads[qing].messages.at(-1)?.text).toContain('空框');
    s=act(s,settleAlbum(s,'save'));
    s=tick(act(s,sendFile(context(s),'document')));
    expect(s.threads[qing].messages.at(-1)?.text).toContain('下一页');
    s=act(s,editAlbum({size:70,wrap:'square',title:'收工以后'}));
    s=act(s,settleAlbum(s,'save'));
    s=act(s,sendFile(context(s),'document'));
    s=tick(act(s,editAlbum({title:'还没发的改稿'})));
    expect(s.facts['c3.sent.title']).toBe('收工以后');
    expect(s.threads[qing].messages.at(-1)?.text).toContain('这版行');
  });
  it('never rewinds a late dinner reply or duplicates the yearbook request',()=>{
    let s=act(win7(),{schedule:[askForPhoto(42000)]});
    s=tick(act(s,{at:may('20:34')}));
    s=tick(act(s,mealEffect(context(s),'照旧带饭，青椒肉丝，不放香菜。')));
    expect(s.at).toBe(may('20:34'));
    expect(s.threads[qing].messages).toHaveLength(1);
    expect(s.facts['c3.bill.outstanding']).toBe(43.4);
  });
  it('saves a specific layout, allows close cancellation, and restores that version after discarding', () => {
    let s = act(win7(), insertPhoto('night', 'paste'));
    expect(albumFits(album(s))).toBe(false);
    s = act(s, editAlbum({ wrap: 'square', size: 69, title: '收工以后' }));
    expect(albumFits(album(s))).toBe(true);
    s = act(s, settleAlbum(s, 'save'));
    expect(albumName(s)).toBe('毕业册_0521.docx');
    s = act(s, editAlbum({ title: '还没定', caption: '随便写两句' }));
    s = act(s, requestAlbumClose(s));
    s = act(s, settleAlbum(s, 'cancel'));
    expect(album(s).title).toBe('还没定');
    expect(unsavedAlbum(s)).toBe(true);
    s = act(s, requestAlbumClose(s));
    s = act(s, settleAlbum(s, 'discard'));
    expect(album(s)).toMatchObject({ photo: 'night', title: '收工以后', caption: '', size: 69, wrap: 'square' });
    expect(s.windows.map(w => w.id)).not.toContain(wordId);
    expect(unsavedAlbum(s)).toBe(false);
  });
  it('requires real window overlap and one separate user movement per frame change', () => {
    let s = win7();
    const overlap = s.windows[0];
    expect(comparePhoto(s, { ...overlap, x: 1200 })).toBeUndefined();
    for (let n = 0; n < 2; n++) {
      s = act(s, comparePhoto(s, overlap));
      expect(s.facts[a.pulse]).toBeUndefined();
    }
    s = act(s, comparePhoto(s, overlap));
    expect(s.facts[a.pulse]).toBe('shadow');
    s = act(s, comparePhoto(s, overlap));
    expect(s.facts[a.pulse]).toBe('splice');
    expect(comparePhoto(s, overlap)).toBeUndefined();
    expect(tick(s, 821).facts[a.pulse]).toBeNull();
    expect(act(s, stopViewer()).facts[a.pulse]).toBeNull();
    expect(s.volume.files).toEqual([nightFile]);
  });
  it('copies a real local reference, handles cancel, and never composites the local preview', () => {
    let s = win7();
    s = act(s, viewerOperation(s, 'copy'));
    expect(canReadPhoto(tick(act(s, stopViewer())), true)).toBe(false);
    s = act(tick(s), { set: { [a.operation]: null, [a.source]: 'local' } });
    expect(canReadPhoto(s, true)).toBe(true);
    expect(comparePhoto(s, s.windows[0])).toBeUndefined();
    s = tick(act(s, viewerOperation(s, 'check')));
    expect(s.facts[a.operation]).toBe('checked');
    s = act(s, { volume: { connected: false } });
    expect(canReadPhoto(s, false)).toBe(false);
    expect(canReadPhoto(s, true)).toBe(true);
  });
});
