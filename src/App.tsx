import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Explorer } from './apps/Explorer';
import { ImageViewer } from './apps/ImageViewer';
import type { MinesweeperState } from './apps/minesweeper';
import { MinesweeperView } from './apps/MinesweeperView';
import { Notepad } from './apps/Notepad';
import { OOChat } from './apps/OOChat';
import { OoLogin, OoMainPanel } from './apps/OoClient';
import { Broadband, NetworkConnections } from './apps/Broadband';
import { XpStartup } from './desktop/XpStartup';
import { RunDialog, TaskManager, SystemProperties, DateTimeProperties } from './apps/XpSystemTools';
import { ControlPanel, DisplayProperties } from './apps/XpControlPanel';
import { useComputerStore } from './engine/computerStore';
import { getOoConversation, ooAuthorName, ooConversationTitle, type ComputerEvent, type OoConversationId } from './engine/computerTypes';
import { CH1_QQ_STORY } from './chapters/ch01/qqStory';
import { pastChats } from './chapters/ch01/pastChats';
import { classifyTransfer, observation } from './chapters/ch01/transfers';
import { locateCough } from './chapters/ch01/audition';
import { CameraFeed } from './chapters/ch01/CameraFeed';
import { replyTimings } from './chapters/ch01/cadence';
import type { CameraAction } from './engine/ooVideo';
import { CH1_CLASS_MEMBERS } from './chapters/ch01/classRoster';
import { playPeriodSound, preloadPeriodSounds, stopPeriodSounds } from './engine/periodSounds';
import './themes/xp/computer-shell.css';
import { SoundRecorder } from './apps/SoundRecorder';
import { VirtualFileDialog, VirtualSaveDialog } from './apps/VirtualFileDialog';
import { MyComputer, RecycleBin } from './apps/SystemFolders';
import { DesktopWindow } from './desktop/DesktopWindow';
import { DesktopIcons, type DesktopIconItem } from './desktop/DesktopIcons';
import { ModalDialog, PowerDialog, PropertiesDialog } from './desktop/SystemDialogs';
import { useDesktopScale } from './desktop/useDesktopScale';
import { useModalLayer } from './desktop/useModalLayer';
import { WindowsMediaPlayer, type MediaTrack } from './apps/WindowsMediaPlayer';
import type { GameFile } from './apps/contracts';
import { audioEngine } from './engine/audioEngine';
import { mountComputerFoley } from './engine/computerFoley';
import { playXpSound, preloadXpSounds, getXpSoundDuration } from './engine/xpSystemSounds';
import { getRuntimeAsset, getRuntimeAssetUrl, loadRuntimeAssetBlob } from './engine/assetManifest';
import { XpIcon, iconForApp, iconForFile } from './components/XpIcons';
import { matchAudioSubtitles, type AudioSubtitleCue } from './engine/audioSubtitles';
import { EventBus } from './engine/eventBus';
import { GameClock, DEFAULT_STORY_START_MS } from './engine/gameClock';
import { useVfsStore } from './engine/vfsStore';
import { migrateLegacyQqSessionSnapshot } from './engine/qqBrandCompat';
import { archiveCompletedChapter, clearSessionSnapshot, loadSessionSnapshot, saveSessionSnapshot, type ImageSnapshot, type SessionSnapshot } from './engine/sessionSaveService';
import { useWindowStore, type WindowState } from './engine/windowStore';
import { diaryReply, diaryText, shutdownLine, examNotesDraft, mathNotesDraft } from './chapters/ch01/definition';
import { useCh1Session } from './chapters/ch01/sessionStore';
import {captureEvening} from './series/core/firstEvening';
import { Ch1Soundscape } from './chapters/ch01/soundscape';
import { EveningOpening } from './chapters/ch01/EveningOpening';
import { getEveningMood } from './chapters/ch01/mood';
import './chapters/ch01/evening.css';
import { zhDesktop, formatVirtualPath } from './locales/zh';

const titleByApp: Record<string, string> = {
 explorer:zhDesktop.explorer, notepad:zhDesktop.notepad, 'image-viewer':zhDesktop.imageViewer, 'sound-recorder':zhDesktop.recorder,
 oo:zhDesktop.localChat, 'media-player':zhDesktop.mediaPlayer, minesweeper:zhDesktop.minesweeper, 'recycle-bin':zhDesktop.recycle,
 computer:zhDesktop.computer, documents:zhDesktop.documents, photos:zhDesktop.photos,
 'oo-login':'QQ 2008', 'oo-main':'QQ 2008', broadband:'连接 宽带连接', 'network-connections':'网络连接', 'connection-properties':'宽带连接 属性',
 'task-manager':'Windows 任务管理器', 'system-properties':'系统属性', 'date-time':'日期和时间 属性', 'control-panel':'控制面板', 'display-properties':'显示 属性', 'volume-control':'音量控制',
};
const defaultBoundsByApp: Record<string, { x?: number; y?: number; width: number; height: number }> = {
  'sound-recorder': { x: 304, y: 164, width: 400, height: 220 },
  oo: { x: 266, y: 116, width: 540, height: 470 },
  'oo-login': { x: 340, y: 188, width: 344, height: 316 },
  'oo-main': { x: 782, y: 54, width: 228, height: 560 },
  broadband: { x: 332, y: 142, width: 360, height: 416 },
  'connection-properties': { x: 322, y: 132, width: 380, height: 430 },
  'network-connections': { x: 122, y: 86, width: 660, height: 470 },
  'task-manager': { x: 276, y: 134, width: 468, height: 430 },
  'control-panel': { x: 142, y: 98, width: 660, height: 470 },
  'system-properties': { x: 305, y: 118, width: 414, height: 490 },
  'display-properties': { x: 305, y: 118, width: 414, height: 490 },
  'date-time': { x: 300, y: 144, width: 424, height: 390 },
  'volume-control': { x: 430, y: 230, width: 174, height: 280 },
  minesweeper: { x: 340, y: 128, width: 192, height: 281 },
  'media-player': { x: 186, y: 112, width: 650, height: 450 },
  'image-viewer': { x: 185, y: 66, width: 660, height: 495 },
  notepad: { x: 140, y: 88, width: 560, height: 400 },
  explorer: { x: 128, y: 92, width: 660, height: 470 },
  computer: { x: 112, y: 72, width: 660, height: 470 },
  'recycle-bin': { x: 120, y: 84, width: 660, height: 440 },
};
const desktopShortcuts = [
 {id:'computer',label:zhDesktop.computer,appId:'computer'},
 {id:'documents',label:zhDesktop.documents,appId:'explorer',path:'我的文档'},
 {id:'recycle',label:zhDesktop.recycle,appId:'recycle-bin'},
 {id:'exam',label:zhDesktop.exam,appId:'explorer',path:'桌面/高考复习'},
 {id:'photos',label:zhDesktop.photos,appId:'explorer',path:'桌面/毕业照片'},
 {id:'audio',label:zhDesktop.recordings,appId:'explorer',path:'桌面/英语录音'},
 {id:'music',label:zhDesktop.music,appId:'explorer',path:'桌面/本地音乐'},
 {id:'minesweeper',label:zhDesktop.minesweeper,appId:'minesweeper'},
 {id:'oo',label:zhDesktop.oo,appId:'oo'},
 {id:'broadband',label:'宽带连接',appId:'broadband'},
 {id:'accounts',label:'上网账号.txt',appId:'notepad',fileId:'account-notes'},
] as const;
const desktopFileIds:Record<string,string>={documents:'my-documents',exam:'review-folder',photos:'graduation-folder',audio:'english-folder',music:'music-folder',minesweeper:'minesweeper-shortcut',oo:'oo-shortcut',accounts:'account-notes'};
const protectedDesktopIcons=new Set(['computer','documents','recycle','broadband']);
const CHAIR_STAGE_1_URL = new URL('assets/chapters/ch01/images/chair-stage1.jpg', document.baseURI).toString();
const CHAIR_STAGE_2_URL = new URL('assets/chapters/ch01/images/chair-stage2.jpg', document.baseURI).toString();

type DialogState =
 | { kind:'close'; windowId:string; documentId:string }
 | { kind:'delete'; file:GameFile }
 | { kind:'properties'; file:GameFile } | { kind:'clearTrash' }
 | { kind:'saveAs'; windowId:string; documentId:string; suggestedName:string; continuation:'close'|'shutdown'|'normal' }
 | { kind:'saveAsAudio'; windowId:string; documentId:string; blob:Blob; suggestedName:string; continuation:'close'|'shutdown'|'normal' }
 | { kind:'openAudio'|'openText'|'sendImage'|'sendFile'; windowId:string; directory:string }
 | null;
const musicCredits=['ch01.music.1','ch01.music.2','ch01.audio.tv'].flatMap((id)=>{const asset=getRuntimeAsset(id);return asset?.attribution?[asset.attribution]:[];});

type ShutdownView = 'none'|'saving'|'closing'|'black'|'breath'|'title';

function localizeSavedWindowTitle(title:string,appId:string,documentId?:string):string{
 if(appId==='computer')return zhDesktop.computer;
 if(appId==='recycle-bin')return zhDesktop.recycle;
 if(appId==='oo')return ooConversationTitle(documentId==='qq-class-3'?'class-3':'akai');
 if(appId==='oo-login'||appId==='oo-main')return 'QQ 2008';
 if(appId==='minesweeper')return zhDesktop.minesweeper;
 if(appId==='media-player')return zhDesktop.mediaPlayer;
 if(appId==='explorer'){const base=title.replace(/ - (资源管理器|Explorador de Windows)$/,'');return (base?formatVirtualPath(base):zhDesktop.computer)+' - '+zhDesktop.explorer;}
 const legacySuffix:Record<string,string>={'notepad':'Bloc de notas','image-viewer':'Visor de imágenes','sound-recorder':'Grabadora de sonidos','media-player':'Reproductor de Windows Media','recycle-bin':'Papelera de reciclaje','oo':'Historial local de OO'};
 const nextSuffix=titleByApp[appId];
 const oldSuffix=legacySuffix[appId];
 let nextTitle=oldSuffix&&nextSuffix&&title.endsWith(' - '+oldSuffix)?title.slice(0,-oldSuffix.length)+nextSuffix:title;
 if(nextTitle.startsWith('Sin título - '))nextTitle='无标题 - '+nextTitle.slice('Sin título - '.length);
 return nextTitle;
}

export function App({onContinueStory}:{onContinueStory?:()=>void}={}){
 const soundscape=useRef(new Ch1Soundscape());
 const [audioSubtitles,setAudioSubtitles]=useState(false);
 const [masterVolume,setMasterVolume]=useState(0.8);
 const [gentleVideo,setGentleVideo]=useState(false);
 const [savingStill,setSavingStill]=useState(false);
 const savingStillRef=useRef(false);
 useEffect(()=>audioEngine.setMasterVolume(masterVolume),[masterVolume]);
 useEffect(()=>audioEngine.setBusVolume('diegeticMusic',0.5),[]);
 const [started,setStarted]=useState(false);
 const [chapterArchived,setChapterArchived]=useState(false);
 const [savedSnapshot,setSavedSnapshot]=useState<SessionSnapshot|null>(null);
  const persistSessionRef=useRef<()=>Promise<boolean>>(async()=>false);
  const returningToTitleRef=useRef(false);
 const [clock,setClock]=useState<GameClock|null>(null);
 const [eventBus,setEventBus]=useState<EventBus|null>(null);
 const [startMenu,setStartMenu]=useState(false);
 const [allPrograms,setAllPrograms]=useState(false);
 const [recentOpen,setRecentOpen]=useState(false);
 const [volumePopup,setVolumePopup]=useState(false);
 const desktopScale=useDesktopScale();
 const [pauseMenu,setPauseMenu]=useState(false);
 const [shutdownOptions,setShutdownOptions]=useState(false);
 const [shutdownView,setShutdownView]=useState<ShutdownView>('none');
 const [shutdownQueue,setShutdownQueue]=useState<string[]>([]);
 const [screenSaver,setScreenSaver]=useState(false);
 const [selectedIcon,setSelectedIcon]=useState<string|null>(null);
 const [desktopMenu,setDesktopMenu]=useState<{x:number;y:number;iconId?:string}|null>(null);
  const [desktopSubmenu,setDesktopSubmenu]=useState<'arrange'|'new'|null>(null);
  const [iconPositions,setIconPositions]=useState<Record<string,{x:number;y:number}>>({});
  const [alignIcons,setAlignIcons]=useState(true);
  const [iconRenameRequest,setIconRenameRequest]=useState<{id:string;token:number}>();
  const hiddenWindowsRef=useRef<{ids:string[];focusedId:string|null}|null>(null);
 const [netBalloon,setNetBalloon]=useState(false);
 const computer=useComputerStore();
 const [runOpen,setRunOpen]=useState(false);
 const [runError,setRunError]=useState<string|undefined>();
 const [logoffOptions,setLogoffOptions]=useState(false);
 const [ooBalloon,setOoBalloon]=useState<{messageId:string;conversationId:OoConversationId;author:string;text:string}|null>(null);
  const deliveryGuardRef=useRef(false);
  const transferCheckingRef=useRef(false);
 const [ooTrayMenu,setOoTrayMenu]=useState(false);
 const [taskbarMenu,setTaskbarMenu]=useState<{x:number;y:number;windowId?:string}|null>(null);
 const computerEventRef=useRef<(event:ComputerEvent)=>void>(()=>{});
 const notificationCancelRef=useRef<(()=>void)|null>(null);
  const networkNotificationCancelRef=useRef<(()=>void)|null>(null);
 const enteredDesktopRef=useRef(false);
 const mineProgress = useRef<MinesweeperState | undefined>(undefined);
 const launching = useRef(false);
 const [launchError, setLaunchError] = useState('');
 const [loadingSave, setLoadingSave] = useState(true);
 const returnPowerPhaseRef=useRef<'users'|'desktop'>('desktop');
 const [buffers,setBuffers]=useState<Record<string,string>>({});
 const [dirtyDocuments,setDirtyDocuments]=useState<Record<string,boolean>>({});
 const [audioBuffers,setAudioBuffers]=useState<Record<string,Blob>>({});
 const [explorerPaths,setExplorerPaths]=useState<Record<string,string>>({});
  const explorerDirectoryIdsRef=useRef(new Map<string,string>());
 const [imageStages,setImageStages]=useState<Record<string,1|2>>({});
 const [imageSnapshots,setImageSnapshots]=useState<Record<string,ImageSnapshot>>({});
 const [recordingSnapshots,setRecordingSnapshots]=useState<Record<string,ImageSnapshot>>({});
 const [dialog,setDialog]=useState<DialogState>(null);
 const [saveAsName,setSaveAsName]=useState('');
 const [saveAsDirectory,setSaveAsDirectory]=useState('我的文档');
 const [overwriteTarget,setOverwriteTarget]=useState<GameFile|null>(null);
 const savingRef=useRef(false);
 const [finalLineVisible,setFinalLineVisible]=useState(false);
 const [finalReveal,setFinalReveal]=useState<{documentId:string;count:number}|null>(null);
 const powerIntentRef=useRef<'off'|'restart'|'logoff'>('off');
 const [virtualAudioUrls,setVirtualAudioUrls]=useState<Record<string,string>>({});
 const [audioSubtitleCues,setAudioSubtitleCues]=useState<Record<string,{revision:number;cues:readonly AudioSubtitleCue[]}>>({});
 const virtualAudioUrlCacheRef=useRef(new Map<string,{url:string;revision:number}>());
 const [vfsNotice,setVfsNotice]=useState<string|null>(null);
 const stageRef=useRef<HTMLElement|null>(null);
 useEffect(()=>{let active=true;void loadSessionSnapshot().then((snapshot)=>{if(active)setSavedSnapshot(snapshot)}).catch(()=>{if (active) setLaunchError('无法读取这一晚的存档。请重新加载后再试。')}).finally(()=>{if (active) setLoadingSave(false);});return()=>{active=false}},[]);
 const composingRef=useRef(false);
 const [screensaverStage,setScreensaverStage]=useState<1|2>(1);
 const diaryReadDeadlineRef=useRef<{clock:GameClock;windowId:string;text:string|undefined;deadline:number}|null>(null);
 const diaryCancelRef=useRef<(()=>void)|null>(null);
 const interruptReply=useRef<(()=>void)|null>(null);
 const videoEdit=useRef(0);
 const shutdownCancelsRef=useRef<Array<()=>void>>([]);

 const windows=useWindowStore((state)=>state.windows);
 const focusedId=useWindowStore((state)=>state.focusedId);
 const vfsFiles=useVfsStore((state)=>state.files);
 const vfsTrash=useVfsStore((state)=>state.trash);
  const clipboardMode=useVfsStore((state)=>state.clipboardMode);
 const volumeInfo=useVfsStore((state)=>state.volumeInfo);
 const vfsReady=useVfsStore((state)=>state.ready);
 const vfsError=useVfsStore((state)=>state.error);
 const initializeVfs=useVfsStore((state)=>state.initialize);
 const saveVfsFile=useVfsStore((state)=>state.save);
 const createVfsText=useVfsStore((state)=>state.createText);
 const createVfsBinaryFile=useVfsStore((state)=>state.createFile);
 const readVfsContent=useVfsStore((state)=>state.readFileContent);
 const createVfsDirectory=useVfsStore((state)=>state.createDirectory);
 const renameVfsFile=useVfsStore((state)=>state.rename);
 const deleteVfsFile=useVfsStore((state)=>state.deleteToTrash);
 const restoreVfsFile=useVfsStore((state)=>state.restore);
 const permanentlyDeleteVfsFile=useVfsStore((state)=>state.permanentlyDelete);
 const clearVfsTrash=useVfsStore((state)=>state.clearTrash);
 const copyVfsFiles=useVfsStore((state)=>state.copy);
 const cutVfsFiles=useVfsStore((state)=>state.cut);
 const pasteVfsFiles=useVfsStore((state)=>state.paste);
 function dismissScreensaver(){useCh1Session.getState().endChairObservation('screensaver');setScreenSaver(false);}
 const diaryPhase=useCh1Session((state)=>state.diaryReplyPhase);
 const screenSaverUsed=useCh1Session((state)=>state.screensaverUsed);
 const gameTimeMs=useCh1Session((state)=>state.gameTimeMs);
 const setGameTime=useCh1Session((state)=>state.setGameTime);
 const fileHistory=useCh1Session(state=>state.events);
 const recentFiles = useMemo(() => {
   const visits = fileHistory.filter(event => ['file.opened', 'file.saved_as', 'audio.saved_as', 'image.navigated'].includes(event.type));
   const history = [...new Set([...visits.map(event => event.targetId).reverse(), 'diary', 'chat-log', 'exam-notes'])];
   return history.flatMap(id => vfsFiles.filter(file => file.id === id && file.kind === 'file')).slice(0, 6);
 }, [fileHistory, vfsFiles]);
 const eveningMood=getEveningMood(computer,gameTimeMs,diaryPhase);
 useEffect(()=>{if(started)soundscape.current.setMood(eveningMood);},[eveningMood,started]);
 const foleyActive=useRef(false);
 foleyActive.current=started&&!pauseMenu&&!screenSaver&&shutdownView==='none'&&!finalLineVisible&&['desktop','users'].includes(computer.phase);
 useEffect(()=>{
   if(!started||!clock||!stageRef.current)return;
   return mountComputerFoley(stageRef.current,{isActive:()=>foleyActive.current&&clock.isRunning});
 },[started,clock]);

  useEffect(()=>{
   const mediaPlayerOpen=windows.some((item)=>item.appId==='media-player');
   const needed=vfsFiles.filter((file)=>file.kind==='file'&&file.size>0&&((file.mime?.startsWith('audio/')&&(mediaPlayerOpen||windows.some((item)=>item.appId==='sound-recorder'&&item.documentId===file.id)))||(file.mime?.startsWith('image/')&&windows.some((item)=>item.appId==='image-viewer'&&item.documentId===file.id))));
   const revisions=new Map(needed.map((file)=>[file.id,file.revision??0]));
   const cache=virtualAudioUrlCacheRef.current;
   for(const [id,cached] of cache){if(revisions.get(id)!==cached.revision){URL.revokeObjectURL(cached.url);cache.delete(id);}}
   setVirtualAudioUrls((current)=>{const next={...current};let changed=false;for(const id of Object.keys(next)){if(!cache.has(id)){delete next[id];changed=true;}}return changed?next:current;});
   let active=true;
   for(const file of needed){if(cache.has(file.id))continue;void readVfsContent(file.id).then(async(blob)=>{if(!active||cache.has(file.id)||blob.size===0)return;const url=URL.createObjectURL(blob);const cached={url,revision:file.revision??0};cache.set(file.id,cached);setVirtualAudioUrls((current)=>({...current,[file.id]:url}));const track=file.assetId?getRuntimeAsset(file.assetId)?.subtitles:undefined;const cues=await matchAudioSubtitles(blob,track);if(cache.get(file.id)===cached&&cues)setAudioSubtitleCues((current)=>({...current,[file.id]:{revision:file.revision??0,cues}}));}).catch(()=>undefined);}
   return()=>{active=false};
  },[windows,vfsFiles,readVfsContent]);
  useEffect(()=>()=>{for(const cached of virtualAudioUrlCacheRef.current.values())URL.revokeObjectURL(cached.url);virtualAudioUrlCacheRef.current.clear();},[]);

 const recordEvent=useCallback((type:string,actor:'player'|'system'|'anomaly',targetId?:string,payload:Record<string,string|number|boolean|null>={})=>{
  const storyTime=clock?.getStoryTimeMs()??DEFAULT_STORY_START_MS;
  eventBus?.commit({chapter:'CH1',type,actor,targetId,payload});
  useCh1Session.getState().record(type,actor,storyTime,targetId,payload);
  const fact=actor==='system'?undefined:observation(type,targetId,payload);
  if(fact)useComputerStore.getState().noteStoryEvent(fact);
 },[clock,eventBus]);

 useEffect(()=>{
   if(dialog?.kind!=='properties'||dialog.file.id!=='unknown-recording')return;
   if(Date.parse(dialog.file.createdAt)!==Date.parse('2008-06-06T22:21:00+08:00'))return;
   useComputerStore.getState().noteStoryEvent('verified-recording-date');
   recordEvent('file.properties','player',dialog.file.id,{createdAt:dialog.file.createdAt});
 },[dialog,recordEvent]);

 async function returnToTitle(){
   if(returningToTitleRef.current)return;
   returningToTitleRef.current=true;
   const wasRunning=clock?.isRunning;
   clock?.pause();
   try{
     if(await persistSessionRef.current()){
       setPauseMenu(false);setStarted(false);setDesktopMenu(null);setTaskbarMenu(null);setVolumePopup(false);
     }else if(wasRunning)clock?.resume();
   }finally{returningToTitleRef.current=false;}
 }
  const openCredentials=()=>{
   const file=useVfsStore.getState().files.find(entry=>entry.id==='account-notes');
   if(file)openApp('notepad',file);else setVfsNotice('找不到文件“上网账号.txt”。');
 };
 function openOo(){
   const client=useComputerStore.getState();client.launchOo();
   openApp(client.oo.phase==='online'||client.oo.phase==='disconnected'?'oo-main':'oo-login');
 }
 function openOoChat(conversationId:OoConversationId='akai'){
   setOoBalloon(null);setOoTrayMenu(false);
   const state=useComputerStore.getState();
   if(state.oo.phase!=='online'&&state.oo.phase!=='disconnected'){openApp('oo-login');return;}
   const id=conversationId==='class-3'?'app-oo-class-3':'app-oo';
   useWindowStore.getState().open({id,appId:'oo',documentId:conversationId==='class-3'?'qq-class-3':'qq-akai',title:ooConversationTitle(conversationId),bounds:conversationId==='class-3'?{x:178,y:94,width:556,height:510}:{x:240,y:92,width:572,height:526},dirty:false});
   recordEvent('qq.conversation_opened','player',conversationId);
 }
 function openUnreadOo(){
   const oo=useComputerStore.getState().oo;
   const latest=[...oo.messages].reverse().find(message=>message.sender!=='self'&&getOoConversation(oo,message.conversationId??'akai').unread>0);
   openOoChat(latest?.conversationId??(getOoConversation(oo,'class-3').unread?'class-3':'akai'));
 }
 async function sendQqFile(fileId:string){
   if(transferCheckingRef.current)return;
   transferCheckingRef.current=true;
   try{
     const service=useVfsStore.getState().service;
     const original=await service?.getNode(fileId);
     const file=useVfsStore.getState().files.find(entry=>entry.id===fileId&&!entry.deleted&&entry.kind==='file');
     if(!service||!original||!file||(!file.mime?.startsWith('image/')&&file.mime!=='audio/wav'))throw new Error('请选择这台电脑里的图片或 WAV 录音。');
     const {content}=await service.readFile(fileId);
     if(!content.size)throw new Error('无法读取所选文件。');
     const {sha256,kind}=await classifyTransfer(content,file.mime);
     const latest=await service.getNode(fileId);
     if(latest.trashed||latest.revision!==original.revision||latest.kind!=='file')throw new Error('文件已经改变或被删除，请重新选择。');
     const state=useComputerStore.getState();
     if(state.phase!=='desktop'||state.oo.phase!=='online'||!state.oo.contacts?.akai||useCh1Session.getState().shutdownPhase!=='idle')return;
     state.sendAttachment({fileId,name:latest.name,bytes:content.size,mime:file.mime,sha256,kind});
   }catch(error){setVfsNotice(error instanceof Error?error.message:'无法发送文件。');}
   finally{transferCheckingRef.current=false;}
 }
  function cameraCommand(action:CameraAction, shot?:number){
    const state=useComputerStore.getState();
    state.cameraAction(action,shot);
    const camera=useComputerStore.getState().oo.camera;
    if(!camera || camera.mode==='closed' || !['test','accept','expand'].includes(action))return;
    const wm=useWindowStore.getState(), win=wm.windows.find(item=>item.id==='app-oo');
    if(!win||win.mode!=='normal')return;
    const width=Math.max(win.bounds.width,camera.enlarged?826:664),height=Math.max(win.bounds.height,608);
    const x=Math.max(0,Math.min(win.bounds.x-(width-win.bounds.width)/2,1024-width));
    const y=Math.max(0,Math.min(win.bounds.y-(height-win.bounds.height)/2,738-height));
    wm.updateBounds(win.id,{x,y,width,height});
  }
  async function handleStill(){
    const before=useComputerStore.getState().oo.camera;
    if(!before||savingStillRef.current)return;
    const files=useVfsStore.getState().files;
    if(before.still==='saved'){
      const file=files.find(entry=>entry.id===before.fileId);
      if(file)openFile(file);
      return;
    }
    if(before.still!=='offered'||before.frozen!=='call')return;
    savingStillRef.current=true;setSavingStill(true);
    try{
      const data=await loadRuntimeAssetBlob('ch01.camera.chenmo.'+(before.portrait??'still'));
      const state=useComputerStore.getState();
      if(state.oo.phase!=='online'||state.oo.camera?.still!=='offered'||state.oo.camera.frozen!=='call'||!clock?.isRunning||!deliveryGuardRef.current)return;
      if(!data||!data.type.startsWith('image/'))throw new Error('接收失败，请重试。');
      const current=useVfsStore.getState().files;
      const parent=current.find(entry=>entry.id==='pictures')??current.find(entry=>entry.id==='my-documents')??current.find(entry=>entry.id==='desktop');
      if(!parent)throw new Error('找不到接收文件的目录。');
      let name='视频截图.jpg';
      for(let i=2;current.some(file=>file.path.toLowerCase()===`${parent.path}/${name}`);i++)name=`视频截图 (${i}).jpg`;
      const created=await createVfsBinaryFile(parent.id,name,data,{mimeType:'image/jpeg',defaultAppId:'image-viewer'});
      useComputerStore.getState().saveCameraStill(created.id);
    }catch(error){setVfsNotice(error instanceof Error?error.message:'接收失败，请重试。');}
    finally{savingStillRef.current=false;setSavingStill(false);}
  }
  function signOutOo(){
   useComputerStore.getState().signOutOo();setOoBalloon(null);setOoTrayMenu(false);
   for(const window of [...useWindowStore.getState().windows])if(['oo-main','oo'].includes(window.appId))closeNow(window,'system');
   openApp('oo-login');
 }
 function exitOo(){
   useComputerStore.getState().exitOo();setOoBalloon(null);setOoTrayMenu(false);
   for(const window of [...useWindowStore.getState().windows])if(['oo','oo-main','oo-login'].includes(window.appId))closeNow(window,'system');
 }
 function runCommand(value:string){
   const command=value.trim().replace(/^"|"$/g,'');
   const key=command.toLowerCase().replace(/\.exe$/,'');
   const apps:Record<string,string>={notepad:'notepad',sndrec32:'sound-recorder',wmplayer:'media-player',winmine:'minesweeper',taskmgr:'task-manager',control:'control-panel','control.exe':'control-panel','ncpa.cpl':'network-connections','timedate.cpl':'date-time','desk.cpl':'display-properties','sysdm.cpl':'system-properties',winver:'system-properties',sndvol32:'volume-control',oo:'oo',qq:'oo',explorer:'computer'};
   if(apps[key]){setRunOpen(false);setRunError(undefined);openApp(apps[key]);return;}
   const path=command.replace(/^C:\\?/i,'').replaceAll('\\','/').replace(/\/$/,'');
   const file=useVfsStore.getState().files.find(entry=>entry.path.toLowerCase()===path.toLowerCase());
   if(file){setRunOpen(false);setRunError(undefined);openFile(file);return;}
   setRunError('Windows 找不到文件“'+command+'”。请确定文件名是否正确后，再试一次。');void playPeriodSound('error');
 }
  computerEventRef.current=event=>{
    recordEvent(event.type,event.actor,undefined,event.payload);
    if(event.type==='oo.video.smile'||event.type==='oo.video.frozen')useCh1Session.getState().markAnomalySeen(event.type);
   if(event.type==='computer.desktop_ready'){
     enteredDesktopRef.current=true;void playPeriodSound(event.payload.startup===false?'relogon':'startup');
   }
   if(event.type==='computer.logging_off')void playPeriodSound('logoff');
   if(event.type==='network.connected'){
     useCh1Session.getState().setNetworkConnected(true);setNetBalloon(true);void playXpSound('balloon',0.4);
     for(const window of [...useWindowStore.getState().windows])if(window.appId==='broadband')closeNow(window,'system');
     networkNotificationCancelRef.current?.();networkNotificationCancelRef.current=clock?.schedule(5000,()=>setNetBalloon(false))??null;
   }
   if(event.type==='network.disconnected'){useCh1Session.getState().setNetworkConnected(false);networkNotificationCancelRef.current?.();setNetBalloon(false);}
   if(event.type==='oo.logged_in'){
     for(const window of [...useWindowStore.getState().windows])if(window.appId==='oo-login')closeNow(window,'system');
     openApp('oo-main');
   }
   if(event.type==='oo.message_received'){
     const oo=useComputerStore.getState().oo;
     const message=oo.messages.find(entry=>entry.id===event.payload.messageId);
     if(message&&deliveryGuardRef.current){
       const conversationId=message.conversationId??'akai';
       const targetWindowId=conversationId==='class-3'?'app-oo-class-3':'app-oo';
       const winState=useWindowStore.getState();
       const alreadyViewing=winState.focusedId===targetWindowId&&winState.windows.some(win=>win.id===targetWindowId&&win.mode!=='minimized');
       if(oo.soundEnabled)void playPeriodSound('qqMessage');
       if(!alreadyViewing){
         setOoBalloon({messageId:message.id,conversationId,author:ooAuthorName(message.sender),text:message.text});
         notificationCancelRef.current?.();notificationCancelRef.current=clock?.schedule(9000,()=>setOoBalloon(null))??null;
       }
     }
   }
   if(event.type==='oo.message_sent'&&['diary-later','diary-wait'].includes(String(event.payload.quickReplyId))&&useWindowStore.getState().focusedId==='app-oo'&&deliveryGuardRef.current){
     const diary=useVfsStore.getState().files.find(file=>file.id==='diary');
     if(diary)openApp('notepad',diary);
   }
   if(event.type==='oo.messages_read')setOoBalloon(current=>current&&current.conversationId!==event.payload.conversationId?current:null);
   if(['network.authentication_failed','oo.login_failed','oo.send_failed'].includes(event.type))void playPeriodSound('error');
   if(event.type==='oo.connection_lost'&&event.payload.reason==='player')void playPeriodSound('information');
 };
 useEffect(()=>{
   if(!clock||!started)return;
   const release=useComputerStore.getState().bind({clock,onEvent:event=>computerEventRef.current(event),story:CH1_QQ_STORY,canDeliver:()=>deliveryGuardRef.current&&!composingRef.current&&(!document.activeElement?.matches('input,textarea,[contenteditable="true"]')||clock.getIdleMs()>=800)&&![...document.querySelectorAll<HTMLAudioElement>('.recorder-app audio')].some(audio=>!audio.paused&&!audio.ended)});
   for(const event of useCh1Session.getState().events){
     const fact=event.actor==='system'?undefined:observation(event.type,event.targetId,event.payload);
     if(fact)useComputerStore.getState().noteStoryEvent(fact);
   }
   void preloadPeriodSounds();
   if(useComputerStore.getState().phase==='off')useComputerStore.getState().boot();
   return()=>{notificationCancelRef.current?.();networkNotificationCancelRef.current?.();release();stopPeriodSounds();};
 },[clock,started]);
 useEffect(()=>{useCh1Session.getState().setNetworkConnected(computer.network.phase==='connected');},[computer.network.phase]);
 const ooProgressBoundsRef=useRef<{id:string;bounds:WindowState['bounds']}|null>(null);
 useEffect(()=>{
  const login=windows.find(item=>item.appId==='oo-login');
  const previous=ooProgressBoundsRef.current;
  if(computer.oo.phase==='signing-in'&&login){
   if(previous?.id===login.id)return;
   ooProgressBoundsRef.current={id:login.id,bounds:{...login.bounds}};
   useWindowStore.setState(state=>({windows:state.windows.map(item=>item.id===login.id?{...item,bounds:{x:782,y:54,width:228,height:560}}:item)}));
  }else if(previous){
   ooProgressBoundsRef.current=null;
   useWindowStore.setState(state=>({windows:state.windows.map(item=>item.id===previous.id?{...item,bounds:previous.bounds}:item)}));
  }
 },[computer.oo.phase,windows]);
 const standbyPausedRef=useRef(false);
 useEffect(()=>{
   if(!clock)return;
   if(computer.phase==='standby'){standbyPausedRef.current=true;clock.pause();}
   else if(standbyPausedRef.current){standbyPausedRef.current=false;clock.resume();}
 },[clock,computer.phase]);

 const beginGame=useCallback(async(continueSaved:boolean=false)=>{
  if (launching.current || loadingSave) return;
  launching.current = true;
  setLaunchError('');
  void audioEngine.unlock().catch(()=>false);
  try {
  let snapshot = continueSaved ? await loadSessionSnapshot() : null;
  if (continueSaved && (!snapshot || snapshot.schemaVersion !== 1)) throw new Error('无法继续当前存档，请重新加载后再试。');
  const storyClock=new GameClock({startAtMs:snapshot?.storyTimeMs??DEFAULT_STORY_START_MS});
   if(snapshot){await initializeVfs(()=>storyClock.getStoryTimeMs());snapshot=migrateLegacyQqSessionSnapshot(snapshot,useVfsStore.getState().files);}
  const focusSource={
   isActive:()=>document.hasFocus()&&Boolean(useWindowStore.getState().focusedId),
   subscribe:(listener:()=>void)=>{const unsubscribe=useWindowStore.subscribe((state,previous)=>{if(state.focusedId!==previous.focusedId)listener()});window.addEventListener('focus',listener);window.addEventListener('blur',listener);return()=>{unsubscribe();window.removeEventListener('focus',listener);window.removeEventListener('blur',listener)};},
  };
  const bus=new EventBus(storyClock,{activeFocus:focusSource});
   enteredDesktopRef.current = Boolean(snapshot && (!snapshot.computer || snapshot.computer.phase === 'desktop'
      || snapshot.computer.phase === 'standby' || snapshot.events.some(event => event.type === 'computer.desktop_ready')));
     mineProgress.current = snapshot?.windows.some(item => item.appId === 'minesweeper') ? snapshot.minesweeper : undefined;
     setGentleVideo(snapshot?.gentleVideo??false);
    // An interrupted line belongs to the text already shown. Never replay it on reload.
    if(snapshot?.diaryReplyPhase==='started') snapshot={...snapshot,diaryReplyPhase:'completed'};
   if(snapshot){
    useComputerStore.getState().hydrate(snapshot.computer,snapshot.networkConnected);
    useCh1Session.setState({chairStage:snapshot.chairStage,chairStage1Observed:snapshot.chairStage1Observed,chairObservationIds:[...snapshot.windows.filter((item)=>item.appId==='image-viewer'&&snapshot.imageStages[item.id]!==undefined).map((item)=>item.id),...(snapshot.screenSaverActive?['screensaver']:[])],observedAnomalyIds:snapshot.observedAnomalyIds,diaryReplyPhase:snapshot.diaryReplyPhase,screensaverUsed:snapshot.screensaverUsed,finalLinePhase:snapshot.finalLinePhase,shutdownPhase:'idle',networkConnected:snapshot.networkConnected,gameTimeMs:snapshot.gameTimeMs,nextEventSeq:snapshot.nextEventSeq,events:snapshot.events});
   const localizedWindows=snapshot.windows.map(item=>{const fixed=['sound-recorder','minesweeper','oo-login'].includes(item.appId);const size=defaultBoundsByApp[item.appId];const loginFromProgress=item.appId==='oo-login'&&snapshot?.computer?.oo.phase==='signing-in';return {...item,title:localizeSavedWindowTitle(item.title,item.appId,item.documentId),...(fixed?{bounds:{...item.bounds,...(loginFromProgress?{x:size.x??340,y:size.y??188}:{}),width:size.width,height:size.height},mode:item.mode==='minimized'?'minimized' as const:'normal' as const,minimizedFrom:'normal' as const,restoreBounds:undefined}:{})};});useWindowStore.getState().hydrate(localizedWindows,snapshot.focusedId);setBuffers(snapshot.buffers);setAudioSubtitles(snapshot.audioSettings?.subtitles??false);setMasterVolume(snapshot.audioSettings?.masterVolume??0.8);setAudioBuffers(snapshot.audioBuffers??{});setDirtyDocuments(snapshot.dirtyDocuments);setExplorerPaths(snapshot.explorerPaths);setImageStages(snapshot.imageStages);setImageSnapshots(snapshot.imageSnapshots??{});setRecordingSnapshots(snapshot.recordingSnapshots??{});setScreenSaver(snapshot.screenSaverActive??false);setScreensaverStage(snapshot.screensaverStage??snapshot.chairStage);setSavedSnapshot(snapshot);setGameTime(snapshot.gameTimeMs);setIconPositions(snapshot.desktop?.positions??{});setAlignIcons(snapshot.desktop?.alignToGrid??true);
  }else{
    useComputerStore.getState().reset();useWindowStore.getState().reset();useCh1Session.getState().reset();setBuffers({});setAudioBuffers({});setDirtyDocuments({});setExplorerPaths({});setImageStages({});setImageSnapshots({});setRecordingSnapshots({});setShutdownQueue([]);setShutdownView('none');setScreenSaver(false);setGameTime(0);
   await initializeVfs(()=>storyClock.getStoryTimeMs());await useVfsStore.getState().restartFromSeed();await clearSessionSnapshot();setSavedSnapshot(null);
    setRunOpen(false);setLogoffOptions(false);setOoBalloon(null);setOoTrayMenu(false);setTaskbarMenu(null);setIconPositions({});setAlignIcons(true);setSelectedIcon(null);setDesktopMenu(null);hiddenWindowsRef.current=null;
  }
  useCh1Session.getState().setShutdownPhase('idle');setClock(storyClock);setEventBus(bus);setStarted(true);
 } catch (error) {
    setLaunchError(error instanceof Error ? error.message : '无法打开虚拟电脑，请重新加载后再试。');
   } finally { launching.current = false; }
 },[initializeVfs,setGameTime,loadingSave]);

 useEffect(()=>{
  if(!started||!clock)return;
  void initializeVfs(()=>clock.getStoryTimeMs());
 },[started,clock,initializeVfs]);
 useEffect(()=>{
  if(!started||!clock)return;
  const tick=window.setInterval(()=>setGameTime(clock.getStoryTimeMs()-DEFAULT_STORY_START_MS),250);
  const input=()=>clock.signalInput();
  const beginComposition=()=>{composingRef.current=true;clock.signalInput();};
  const endComposition=()=>{composingRef.current=false;clock.signalInput();};
  window.addEventListener('compositionstart',beginComposition,true);window.addEventListener('compositionend',endComposition,true);
  window.addEventListener('pointerdown',input,true);window.addEventListener('pointermove',input,true);window.addEventListener('keydown',input,true);window.addEventListener('wheel',input,{capture:true,passive:true});
  return()=>{window.clearInterval(tick);window.removeEventListener('compositionstart',beginComposition,true);window.removeEventListener('compositionend',endComposition,true);composingRef.current=false;window.removeEventListener('pointerdown',input,true);window.removeEventListener('pointermove',input,true);window.removeEventListener('keydown',input,true);window.removeEventListener('wheel',input,true)};
 },[started,clock,setGameTime]);
 useEffect(()=>{
  if(!started||!clock)return;
  const persist=async()=>{if(shutdownView!=='none')return false;const session=useCh1Session.getState();const windowsState=useWindowStore.getState();const storyTimeMs=clock.getStoryTimeMs();const snapshot:SessionSnapshot={schemaVersion:1,storyTimeMs,gameTimeMs:storyTimeMs-DEFAULT_STORY_START_MS,chairStage:session.chairStage,chairStage1Observed:session.chairStage1Observed,observedAnomalyIds:session.observedAnomalyIds,diaryReplyPhase:session.diaryReplyPhase,screensaverUsed:session.screensaverUsed,screenSaverActive:screenSaver,screensaverStage,finalLinePhase:session.finalLinePhase,shutdownPhase:session.shutdownPhase,networkConnected:session.networkConnected,computer:useComputerStore.getState().snapshot(),minesweeper:mineProgress.current,desktop:{positions:iconPositions,alignToGrid:alignIcons},nextEventSeq:session.nextEventSeq,events:session.events,windows:windowsState.windows,focusedId:windowsState.focusedId,buffers,gentleVideo,audioSettings:{subtitles:audioSubtitles,masterVolume},audioBuffers:Object.fromEntries(Object.entries(audioBuffers).filter(([id])=>dirtyDocuments[id])),dirtyDocuments,explorerPaths,imageStages,imageSnapshots,recordingSnapshots,savedAt:Date.now()};try{await saveSessionSnapshot(snapshot);setSavedSnapshot(snapshot);return true;}catch(error){setVfsNotice(error instanceof Error?error.message:'自动保存失败。');return false;}};
  persistSessionRef.current=persist;
  const interval=window.setInterval(()=>void persist(),1000);const debounce=window.setTimeout(()=>void persist(),400);
  return()=>{window.clearInterval(interval);window.clearTimeout(debounce)};
 },[started,clock,shutdownView,audioSubtitles,masterVolume,buffers,audioBuffers,dirtyDocuments,explorerPaths,imageStages,imageSnapshots,recordingSnapshots,screenSaver,screensaverStage,iconPositions,alignIcons,gentleVideo]);
 useEffect(()=>()=>{diaryCancelRef.current?.();for(const cancel of shutdownCancelsRef.current)cancel();eventBus?.dispose();clock?.dispose()},[eventBus,clock]);

 useEffect(()=>{
  if(!started||!clock)return;
  const scene=soundscape.current;
  void scene.start();
  preloadXpSounds();
  const sync=(running:boolean)=>{if(running)void audioEngine.resume();else void audioEngine.suspend();};
  sync(clock.isRunning);
  const unsubscribe=clock.subscribeRunState(sync);
  return()=>{unsubscribe();scene.stop();};
 },[started,clock]);

 useEffect(()=>{
    if(!vfsReady)return;
    const locations=explorerDirectoryIdsRef.current;const explorers=windows.filter(item=>item.appId==='explorer');const alive=new Set(explorers.map(item=>item.id));for(const id of locations.keys())if(!alive.has(id))locations.delete(id);
    setExplorerPaths(current=>{let next=current;for(const window of explorers){const path=current[window.id]??'';if(!path)continue;const knownId=locations.get(window.id);const directory=knownId?vfsFiles.find(file=>file.id===knownId&&file.kind==='directory'):vfsFiles.find(file=>file.path===path&&file.kind==='directory');if(directory){locations.set(window.id,directory.id);if(path!==directory.path)next={...next,[window.id]:directory.path};}else {let parent=path.includes('/')?path.slice(0,path.lastIndexOf('/')):'';while(parent&&!vfsFiles.some(file=>file.kind==='directory'&&file.path===parent))parent=parent.includes('/')?parent.slice(0,parent.lastIndexOf('/')):'';locations.delete(window.id);const fallback=vfsFiles.find(file=>file.kind==='directory'&&file.path===parent);if(fallback)locations.set(window.id,fallback.id);next={...next,[window.id]:parent};}}return next;});
  },[vfsFiles,windows,vfsReady]);

  const modalKey=overwriteTarget?'overwrite':vfsNotice?'system-error':dialog?.kind??(shutdownQueue.length?'power-'+shutdownQueue[0]:shutdownOptions?'power':logoffOptions?'logoff':runOpen?'run':pauseMenu?'pause':'');
  const desktopBlocked=Boolean(modalKey||computer.phase!=='desktop'||screenSaver||finalLineVisible||shutdownView!=='none');
  deliveryGuardRef.current=started&&!desktopBlocked&&useCh1Session.getState().shutdownPhase==='idle';
  const menuShowing = Boolean(startMenu || volumePopup || desktopMenu || taskbarMenu || ooTrayMenu);
  const protectedActivity = desktopBlocked || menuShowing;
  const diaryWindow=windows.find((item)=>item.appId==='notepad'&&item.documentId==='diary');
 const diaryWindowId=diaryWindow?.id;const diaryWindowMode=diaryWindow?.mode;
 useEffect(()=>{
   if(!started||!clock)return;
   const interrupt=()=>interruptReply.current?.();
   const events=['keydown','beforeinput','compositionstart','pointerdown','blur'] as const;
   for(const event of events)window.addEventListener(event,interrupt,true);
   return()=>{for(const event of events)window.removeEventListener(event,interrupt,true);interrupt();};
 },[started,clock]);
 useEffect(()=>{
  diaryCancelRef.current?.();diaryCancelRef.current=null;
  if(!clock||!started||!diaryWindowId||diaryWindowMode==='minimized'||focusedId!==diaryWindowId||diaryPhase!=='waiting'){diaryReadDeadlineRef.current=null;return;}
  if(protectedActivity){if(!pauseMenu)diaryReadDeadlineRef.current=null;return;}
  const previous=diaryReadDeadlineRef.current;
  if(!previous||previous.clock!==clock||previous.windowId!==diaryWindowId||previous.text!==buffers.diary)diaryReadDeadlineRef.current={clock,windowId:diaryWindowId,text:buffers.diary,deadline:clock.getElapsedMs()+7000};
  const delay=Math.max(0,diaryReadDeadlineRef.current!.deadline-clock.getElapsedMs());
  let cancel:()=>void=()=>undefined;
  const tryReply=()=>{
   const latest=useCh1Session.getState();
   if(latest.diaryReplyPhase!=='waiting'||latest.shutdownPhase!=='idle'||latest.finalLinePhase!=='waiting'||useWindowStore.getState().focusedId!==diaryWindowId)return;
   if(!document.hasFocus()||composingRef.current||clock.getIdleMs()<1000||document.querySelector('.notepad-app [role="menu"]')){cancel=clock.schedule(250,tryReply);return;}
   const current=useVfsStore.getState().files.find((file)=>file.id==='diary');
   if(!current||!latest.beginDiaryReply())return;
   const value=buffers.diary??current.content??diaryText;
   const suffix=value.endsWith('\n')?'\n':'\n\n';
   const prefix=value+suffix;
   setBuffers((items)=>({...items,diary:prefix+diaryReply[0]}));
   setDirtyDocuments((items)=>({...items,diary:true}));
   useWindowStore.getState().setDirty(diaryWindowId,true);
    const rhythm=useComputerStore.getState().oo.camera?.imitation;
    if(rhythm)void soundscape.current.key('copy0');else void soundscape.current.typing();
   // Once the first character lands this run owns its own timers, independent
   // of the waiting effect. User input always wins, including IME and undo.
   let count=1;
   const finish=()=>{
     if(interruptReply.current!==finish)return;
     interruptReply.current=null;
     pending.forEach(stop=>stop());
     latest.completeDiaryReply();
     recordEvent('notepad.auto_reply','anomaly','diary',{text:diaryReply.slice(0,count),interrupted:count<diaryReply.length});
   };
    const pending=replyTimings(rhythm).map(delay=>clock.schedule(delay,()=>{
     if(!document.hasFocus()||composingRef.current||useWindowStore.getState().focusedId!==diaryWindowId||useCh1Session.getState().shutdownPhase!=='idle'){finish();return;}
     const expected=prefix+diaryReply.slice(0,count);
      if(rhythm)void soundscape.current.key('copy'+count%3);
      const next=expected+diaryReply[count++];
     setBuffers(items=>items.diary===expected?{...items,diary:next}:items);
     if(count===diaryReply.length)finish();
   }));
   interruptReply.current=finish;
  };
  cancel=clock.schedule(delay,tryReply);
  const stop=()=>cancel();diaryCancelRef.current=stop;
  return()=>{stop();if(diaryCancelRef.current===stop)diaryCancelRef.current=null};
 },[clock,started,protectedActivity,pauseMenu,diaryWindowId,diaryWindowMode,focusedId,diaryPhase,buffers.diary,recordEvent]);

 const storyDate=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(DEFAULT_STORY_START_MS+gameTimeMs+computer.display.clockOffsetMs));
 const storyLongDate=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date(DEFAULT_STORY_START_MS+gameTimeMs+computer.display.clockOffsetMs));
 const stageBounds={x:0,y:0,width:1024,height:738};

 function appWindowId(appId:string,file?:GameFile,path=''):string{
  if(appId==='explorer')return 'explorer-'+(path||'root');
  if(file){const state=useWindowStore.getState();const existing=state.windows.find((item)=>item.appId===appId&&item.documentId===file.id);if(existing)return existing.id;const base=appId+'-'+file.id;return state.windows.some((item)=>item.id===base)?base+'-'+state.nextZIndex:base;}
  return 'app-'+appId;
 }
 function pinImage(windowId:string,file:GameFile){
  setImageSnapshots((items)=>({...items,[windowId]:{file}}));
  if(!file.size||file.assetId==='prop.chair.ch01.stage1')return;
  void readVfsContent(file.id).then((blob)=>{if(!blob.size)return;setImageSnapshots((items)=>items[windowId]?.file.id===file.id?{...items,[windowId]:{file,blob}}:items);}).catch(()=>undefined);
 }
 function pinRecording(windowId:string,file:GameFile,blob?:Blob){
  setRecordingSnapshots((items)=>({...items,[windowId]:{file,blob}}));
  if(blob||!file.size)return;
  void readVfsContent(file.id).then((content)=>{if(!content.size)return;setRecordingSnapshots((items)=>items[windowId]?.file.id===file.id?{...items,[windowId]:{file,blob:content}}:items);}).catch(()=>undefined);
 }
 function openUntitledNotepad(){
  const manager=useWindowStore.getState();const id='notepad-draft-'+crypto.randomUUID();
  setBuffers((items)=>({...items,[id]:''}));setDirtyDocuments((items)=>({...items,[id]:false}));
  manager.open({id,appId:'notepad',documentId:id,title:'无标题 - '+titleByApp.notepad,bounds:{x:140+(manager.windows.length%5)*20,y:88+(manager.windows.length%5)*18,width:560,height:400},dirty:false});
  recordEvent('app.opened','player',id,{appId:'notepad',fileName:null});
 }
 function openApp(appId:string,file?:GameFile,path=''){
  if(appId==='oo'){if(path==='conversation')openOoChat('akai');else openOo();return;}
   if(appId==='notepad'&&!file){openUntitledNotepad();return;}
  const id=appWindowId(appId,file,path);
  if(appId==='image-viewer'&&file&&!useWindowStore.getState().windows.some((item)=>item.id===id))pinImage(id,file);
  if(appId==='sound-recorder'&&file&&!useWindowStore.getState().windows.some((item)=>item.id===id))pinRecording(id,file);
  const title=file?file.name+' - '+(titleByApp[appId]??'应用'):(appId==='explorer'?(path?formatVirtualPath(path).split(' › ').pop()+' - '+zhDesktop.explorer:zhDesktop.computer):titleByApp[appId]??appId);
  const index=['oo-login','oo-main','broadband','connection-properties','date-time','system-properties','display-properties'].includes(appId)?0:useWindowStore.getState().windows.length;
  const dirty=Boolean(file&&file.id==='diary'&&dirtyDocuments.diary);
  const pref=defaultBoundsByApp[appId]??{width:650,height:470};
  const winW=Math.min(pref.width,960);const winH=Math.min(pref.height,660);
  const baseX=pref.x??108;const baseY=pref.y??48;
  const winX=Math.min(1024-winW-16,baseX+(index%5)*24);
  const winY=Math.min(738-winH-12,baseY+(index%5)*22);
  useWindowStore.getState().open({id,appId,title,bounds:{x:Math.max(16,winX),y:Math.max(12,winY),width:winW,height:winH},dirty,documentId:file?.id});
  if(appId==='explorer')navigateExplorer(id,path);
  if(file&&file.content!==undefined)setBuffers((items)=>items[file.id]!==undefined?items:{...items,[file.id]:file.content??''});
  if(appId==='notepad'&&file?.id==='diary')setDirtyDocuments((items)=>({...items,diary:items.diary??false}));
  const noteSource=file?.id==='exam-notes'?examNotesDraft:file?.id==='math-notes'?mathNotesDraft:undefined;
  recordEvent(file?'file.opened':'app.opened','player',file?.id,{appId,fileName:file?.name??null,...(noteSource?{original:(buffers[file!.id]??file?.content)===noteSource}:{})});
  if(appId==='image-viewer'&&file?.assetId==='prop.chair.ch01.stage1'&&imageStages[id]===undefined){
   const observationId=id;const stage=useCh1Session.getState().beginChairObservation(observationId);setImageStages((items)=>({...items,[id]:stage}));
   recordEvent('chair.observed','player',file.id,{stage});
  }
 }
 function openDesktopShortcut(shortcut:typeof desktopShortcuts[number]){
    const fileId=desktopFileIds[shortcut.id];
    if(fileId){const file=useVfsStore.getState().files.find(file=>file.id===fileId);if(file)openFile(file);else setVfsNotice('找不到指定的文件或文件夹。');return;}
   const app=shortcut.appId;
  if(app==='explorer')openApp(app,undefined,shortcut.path);
  else openApp(app);
 }
  function desktopFile(id:string){return useVfsStore.getState().files.find(file=>file.id===(desktopFileIds[id]??id));}
  const representedFiles=new Set(Object.values(desktopFileIds));
  const desktopDirectory=vfsFiles.find(file=>file.id==='desktop');
  const desktopItems:DesktopIconItem[]=[
    ...desktopShortcuts.flatMap((shortcut,index)=>{
      const fileId=desktopFileIds[shortcut.id];const file=fileId?vfsFiles.find(file=>file.id===fileId):undefined;
      if(fileId&&(!file||(!['documents','accounts'].includes(shortcut.id)&&filePathParent(file)!==desktopDirectory?.path)))return [];
      return [{id:shortcut.id,label:file?.name??shortcut.label,icon:iconForApp(shortcut.id,vfsTrash.length>0),shortcut:file?.kind==='shortcut'||shortcut.id==='accounts'||shortcut.id==='broadband',renamable:Boolean(file&&!file.readOnly&&!protectedDesktopIcons.has(shortcut.id)),deletable:Boolean(file&&!file.readOnly&&!protectedDesktopIcons.has(shortcut.id)),defaultPosition:{x:10+Math.floor(index/9)*84,y:10+(index%9)*76}}];
    }),
    ...vfsFiles.filter(file=>desktopDirectory&&filePathParent(file)===desktopDirectory.path&&!representedFiles.has(file.id)).map((file,index)=>({id:file.id,label:file.kind==='shortcut'?file.name.replace(/\.lnk$/i,''):file.name,icon:file.kind==='shortcut'?iconForApp(file.appId??'explorer'):iconForFile(file.kind,file.mime,file.appId,file.path),shortcut:file.kind==='shortcut',renamable:!file.readOnly,deletable:!file.readOnly,defaultPosition:{x:10+Math.floor((desktopShortcuts.length+index)/9)*84,y:10+((desktopShortcuts.length+index)%9)*76}})),
  ];
  function selectDesktopIcon(id:string|null){setSelectedIcon(id);setDesktopMenu(null);setDesktopSubmenu(null);setStartMenu(false);setVolumePopup(false);useWindowStore.setState({focusedId:null});}
  function openDesktopIcon(id:string){setDesktopMenu(null);const shortcut=desktopShortcuts.find(item=>item.id===id);if(shortcut)openDesktopShortcut(shortcut);else {const file=desktopFile(id);if(file)openFile(file);}}
  async function renameDesktopIcon(id:string,name:string){const file=desktopFile(id);if(file&&!protectedDesktopIcons.has(id))await renameVirtualFile(file,name);}
  async function renameVirtualFile(file:GameFile,name:string){
    try{await renameVfsFile(file.id,name);const renamed=useVfsStore.getState().files.find(entry=>entry.id===file.id);if(renamed){for(const window of useWindowStore.getState().windows)if(window.documentId===file.id)useWindowStore.getState().setDocument(window.id,file.id,renamed.name+' - '+titleByApp[window.appId]);for(const [windowId,path] of Object.entries(explorerPaths))if(path===file.path||path.startsWith(file.path+'/'))setExplorerPaths(paths=>({...paths,[windowId]:renamed.path+path.slice(file.path.length)}));}recordEvent('file.renamed','player',file.id,{name});}
    catch(error){setVfsNotice(error instanceof Error?error.message:'重命名失败。');}
  }
  function deleteDesktopIcon(id:string){const file=desktopFile(id);if(file&&!protectedDesktopIcons.has(id))setDialog({kind:'delete',file});}
  async function copyDesktopIcon(id:string,cut=false){const file=desktopFile(id);if(!file)return;try{await(cut?cutVfsFiles([file.id]):copyVfsFiles([file.id]));recordEvent(cut?'file.cut':'file.copied','player',file.id,{name:file.name});}catch(error){setVfsNotice(error instanceof Error?error.message:'无法复制文件。');}}
  async function createDesktopItem(kind:'text'|'folder'){
    setDesktopMenu(null);setDesktopSubmenu(null);const directory=useVfsStore.getState().files.find(file=>file.id==='desktop');if(!directory)return;
    const files=useVfsStore.getState().files;const base=kind==='folder'?'新建文件夹':'新建文本文档';const extension=kind==='text'?'.txt':'';let name=base+extension;let index=2;
    while(files.some(file=>filePathParent(file)===directory.path&&file.name.toLowerCase()===name.toLowerCase())){name=base+' ('+index+')'+extension;index++;}
    try{const file=kind==='folder'?await createVfsDirectory(directory.id,name):await createVfsText(directory.id,name);setSelectedIcon(file.id);setIconRenameRequest({id:file.id,token:performance.now()});recordEvent(kind==='folder'?'folder.created':'file.created','player',file.id,{fileName:file.name});}
    catch(error){setVfsNotice(error instanceof Error?error.message:'无法创建文件。');}
  }
  function arrangeDesktopIcons(){const ordered=[...desktopItems].sort((a,b)=>Number(protectedDesktopIcons.has(b.id))-Number(protectedDesktopIcons.has(a.id))||a.label.localeCompare(b.label,'zh-CN'));setIconPositions(Object.fromEntries(ordered.map((item,index)=>[item.id,{x:10+Math.floor(index/9)*84,y:10+(index%9)*76}])));setDesktopMenu(null);setDesktopSubmenu(null);}
  function showDesktop(){
    const manager=useWindowStore.getState();const visible=manager.windows.filter(item=>item.mode!=='minimized');const hidden=hiddenWindowsRef.current;
    if(!visible.length&&hidden){for(const id of hidden.ids)manager.restore(id);if(hidden.focusedId)manager.focus(hidden.focusedId);hiddenWindowsRef.current=null;return;}
    if(!visible.length)return;hiddenWindowsRef.current={ids:visible.map(item=>item.id),focusedId:manager.focusedId};for(const item of visible)manager.minimize(item.id);
  }
  function desktopIconProperties(id:string){setDesktopMenu(null);if(id==='computer')openApp('system-properties');else if(id==='broadband')openApp('connection-properties');else {const file=desktopFile(id);if(file)setDialog({kind:'properties',file});}}
  function openDirectoryById(id:string){const file=useVfsStore.getState().files.find(file=>file.id===id&&file.kind==='directory');if(file)openFile(file);else setVfsNotice('找不到指定的文件夹。');}
  function openFile(file:GameFile){
  if(file.kind==='directory'){openApp('explorer',undefined,file.path);return;}
  if(file.kind==='shortcut'){openApp(file.appId??'explorer');return;}
  const appId=file.appId??(file.mime?.startsWith('image/')?'image-viewer':file.mime?.startsWith('audio/')?'sound-recorder':'notepad');
  openApp(appId,file);
 }
 function closeNow(item:WindowState,actor:'player'|'system'='player'){
   if(item.id==='app-oo' && useComputerStore.getState().oo.camera?.mode!=='closed')useComputerStore.getState().cameraAction(actor==='player'?'hangup':'interrupt');
   if (item.appId === 'minesweeper') mineProgress.current = undefined;
   recordEvent('window.closed',actor,item.documentId??item.id,{appId:item.appId});
  if(item.appId==='sound-recorder')setRecordingSnapshots((items)=>{const next={...items};delete next[item.id];return next;});
  if(item.appId==='image-viewer')setImageSnapshots((items)=>{const next={...items};delete next[item.id];return next;});
  if(item.appId==='notepad'&&item.documentId){const documentId=item.documentId;setBuffers((items)=>{const next={...items};delete next[documentId];return next;});setDirtyDocuments((items)=>({...items,[documentId]:false}));}
  if(item.appId==='sound-recorder'&&item.documentId){const documentId=item.documentId;setAudioBuffers((buffers)=>{const next={...buffers};delete next[documentId];return next;});setDirtyDocuments((documents)=>({...documents,[documentId]:false}));}
  if(item.appId==='image-viewer'&&imageStages[item.id]!==undefined){useCh1Session.getState().endChairObservation(item.id);setImageStages((items)=>{const next={...items};delete next[item.id];return next});}
  useWindowStore.getState().close(item.id);
 }
  function requestClose(item:WindowState){
   if(item.appId==='oo-login'){exitOo();return;}
   if(item.appId==='broadband'&&computer.network.phase!=='connected')useComputerStore.getState().cancelConnect();
   const docId=item.documentId;
  const dirty=Boolean(docId&&dirtyDocuments[docId]);
  if(dirty&&docId){setDialog({kind:'close',windowId:item.id,documentId:docId});return;}
  closeNow(item);
 }
 async function saveDocument(documentId:string):Promise<boolean>{
  const file=useVfsStore.getState().files.find((item)=>item.id===documentId);
  const audio=audioBuffers[documentId];
  const value=buffers[documentId]??file?.content??'';
  if(!file)return false;
  try{if(file.mime?.startsWith('audio/')){if(!audio)return false;await saveVfsFile(documentId,audio);const savedFile=useVfsStore.getState().files.find((entry)=>entry.id===documentId);if(savedFile)for(const window of useWindowStore.getState().windows)if(window.appId==='sound-recorder'&&window.documentId===documentId)pinRecording(window.id,savedFile,audio);}else await saveVfsFile(documentId,value);setDirtyDocuments((items)=>({...items,[documentId]:false}));for(const window of useWindowStore.getState().windows)if(window.documentId===documentId)useWindowStore.getState().setDirty(window.id,false);recordEvent('file.saved','player',documentId,{fileName:file.name});return true;}
  catch(error){setVfsNotice(error instanceof Error?error.message:'无法保存文件。');return false;}
 }
 function updateEditor(windowId:string,documentId:string,value:string){
  setBuffers((items)=>({...items,[documentId]:value}));setDirtyDocuments((items)=>({...items,[documentId]:true}));useWindowStore.getState().setDirty(windowId,true);useCh1Session.getState().record('input.activity','player',clock?.getStoryTimeMs()??0,documentId,{kind:'text-edit'});
 }
 function updateAudioBuffer(windowId:string,documentId:string,audio:Blob|null){setAudioBuffers((items)=>{const next={...items};if(audio)next[documentId]=audio;else delete next[documentId];return next;});setDirtyDocuments((items)=>({...items,[documentId]:audio!==null}));useWindowStore.getState().setDirty(windowId,audio!==null);}
 function filePathParent(file:GameFile|undefined):string{return file?.path.includes('/')?file.path.slice(0,file.path.lastIndexOf('/')):'';}
 function askSaveAs(windowId:string,documentId:string,continuation:'close'|'shutdown'|'normal'){
  const file=useVfsStore.getState().files.find((item)=>item.id===documentId);
  setSaveAsName(file?.name??'无标题.txt');setSaveAsDirectory(filePathParent(file)||'我的文档');
  setDialog({kind:'saveAs',windowId,documentId,suggestedName:file?.name??'无标题.txt',continuation});
 }
 function askAudioSaveAs(windowId:string,documentId:string,blob:Blob,suggestedName:string,continuation:'close'|'shutdown'|'normal'='normal'){const stem=suggestedName.replace(/\.[^/.]+$/,'')||'录音';const name=stem+'.wav';setSaveAsName(name);setSaveAsDirectory(filePathParent(useVfsStore.getState().files.find(file=>file.id===documentId))||'桌面/英语录音');setDialog({kind:'saveAsAudio',windowId,documentId,blob,suggestedName:name,continuation});}
 function offerDocumentSaveAs(windowId:string,documentId:string,continuation:'close'|'shutdown'|'normal'){
  const item=useWindowStore.getState().windows.find((window)=>window.id===windowId);
  if(item?.appId==='sound-recorder'){
   const snapshot=recordingSnapshots[windowId];const audio=audioBuffers[documentId]??snapshot?.blob;
   if(audio){askAudioSaveAs(windowId,documentId,audio,snapshot?.file.name??'录音.wav',continuation);return;}
  }
  askSaveAs(windowId,documentId,continuation);
 }
 function cancelSaveAs(){
   setOverwriteTarget(null);if(dialog&&(dialog.kind==='saveAs'||dialog.kind==='saveAsAudio'))recordEvent(dialog.continuation==='shutdown'?'shutdown.cancelled':'file.save_as_cancelled','player',dialog.documentId);
  const pending=dialog;
  if(pending&&(pending.kind==='saveAs'||pending.kind==='saveAsAudio')&&pending.continuation==='shutdown'){setShutdownQueue([]);setShutdownView('none');useCh1Session.getState().setShutdownPhase('idle');if(returnPowerPhaseRef.current==='users')useComputerStore.setState({phase:'users'});}
  setDialog(null);
 }
 async function confirmSaveAs(overwriteId?:string){
   const pending=dialog;if(!pending||(pending.kind!=='saveAs'&&pending.kind!=='saveAsAudio')||savingRef.current)return;
   const requested=saveAsName.trim();if(!requested){setVfsNotice('请输入文件名。');return;}
   const name=pending.kind==='saveAsAudio'?(/\.wav$/i.test(requested)?requested:requested+'.wav'):(requested.includes('.')?requested:requested+'.txt');
   const source=useVfsStore.getState().files.find(item=>item.id===pending.documentId);
   const parent=useVfsStore.getState().files.find(item=>item.path===saveAsDirectory&&item.kind==='directory');
   const parentId=saveAsDirectory?parent?.id:useVfsStore.getState().service?.rootId;
   if(!parentId){setVfsNotice('虚拟文件系统尚未就绪。');return;}
   const targetPath=(saveAsDirectory?saveAsDirectory+'/':'')+name;
   const existing=useVfsStore.getState().files.find(item=>item.path.toLocaleLowerCase()===targetPath.toLocaleLowerCase());
   if(existing?.kind==='directory'){setVfsNotice('此名称已被文件夹使用。请输入其他文件名。');return;}
   // Each document has one editor, including minimized windows.
   if (existing && useWindowStore.getState().windows.some(item => item.id !== pending.windowId && item.documentId === existing.id)) {
     setOverwriteTarget(null);
     setVfsNotice(`“${existing.name}”已在另一个窗口中打开。请关闭该窗口，或使用其他文件名。`);
     return;
   }
   if (existing && (pending.kind === 'saveAsAudio' ? existing.mime !== 'audio/wav' : !existing.mime?.startsWith('text/'))) {
     setOverwriteTarget(null);
     setVfsNotice('不能用不同类型的文件替换此文件。请使用其他文件名。');
     return;
   }
   if(existing&&existing.id!==overwriteId){setOverwriteTarget(existing);return;}
   savingRef.current=true;
   try{
    let created:GameFile;
    if(pending.kind==='saveAsAudio'){
     if(existing){await saveVfsFile(existing.id,pending.blob);created=useVfsStore.getState().files.find(file=>file.id===existing.id)!;}
     else created=await createVfsBinaryFile(parentId,name,pending.blob,{mimeType:'audio/wav',defaultAppId:'sound-recorder'});
     setAudioBuffers(items=>{const next={...items};delete next[pending.documentId];next[created.id]=pending.blob;return next;});
     pinRecording(pending.windowId,created,pending.blob);
    }else{
     const value=buffers[pending.documentId]??source?.content??'';
     created=existing??await createVfsText(parentId,name);await saveVfsFile(created.id,value);
     setBuffers(items=>{const next={...items};if(source&&source.id!==created.id)next[pending.documentId]=source.content??'';else delete next[pending.documentId];next[created.id]=value;return next;});
    }
    const manager=useWindowStore.getState();
    manager.setDocument(pending.windowId,created.id,created.name+' - '+(pending.kind==='saveAsAudio'?titleByApp['sound-recorder']:titleByApp.notepad));manager.setDirty(pending.windowId,false);
    setDirtyDocuments(items=>({...items,[pending.documentId]:false,[created.id]:false}));setOverwriteTarget(null);setDialog(null);
    recordEvent(pending.kind==='saveAsAudio'?'audio.saved_as':'file.saved_as','player',created.id,{fileName:created.name,overwritten:Boolean(existing)});
    if(pending.continuation==='close'){const item=useWindowStore.getState().windows.find(window=>window.id===pending.windowId);if(item)closeNow(item);}
    else if(pending.continuation==='shutdown')advanceShutdownQueue();
   }catch(error){setVfsNotice(error instanceof Error?error.message:'无法保存文件。');}
   finally{savingRef.current=false;}
  }
  function discardDocument(documentId:string){
  const file=useVfsStore.getState().files.find((item)=>item.id===documentId);
  setBuffers((items)=>{const next={...items};if(file?.content!==undefined)next[documentId]=file.content;else delete next[documentId];return next;});
  setAudioBuffers((items)=>{const next={...items};delete next[documentId];return next;});
  setDirtyDocuments((items)=>({...items,[documentId]:false}));
  for(const item of useWindowStore.getState().windows)if(item.documentId===documentId)useWindowStore.getState().setDirty(item.id,false);
 }
 async function resolveClose(choice:'save'|'discard'|'cancel'){
  if(dialog?.kind!=='close')return;const pending=dialog;
  if(choice==='cancel'){recordEvent('document.close_cancelled','player',pending.documentId);setDialog(null);return;}
  if(choice==='save'){const saved=await saveDocument(pending.documentId);if(!saved){offerDocumentSaveAs(pending.windowId,pending.documentId,'close');return;}}
  if(choice==='discard'){discardDocument(pending.documentId);recordEvent('document.discarded','player',pending.documentId);}
  const item=useWindowStore.getState().windows.find((w)=>w.id===pending.windowId);setDialog(null);if(item)closeNow(item);
 }
 const anomalyIds=useCh1Session((state)=>state.observedAnomalyIds);

   function collectPowerDocuments(){
   const dirtyWindows=useWindowStore.getState().windows.filter(item=>item.dirty||(item.documentId&&dirtyDocuments[item.documentId]));
   const ids=dirtyWindows.map(item=>item.id);setShutdownQueue(ids);useCh1Session.getState().setShutdownPhase(ids.length?'confirmDocuments':'shuttingDown');
   if(ids.length===0)finishPowerRequest();
  }
  function requestRestart(){
    returnPowerPhaseRef.current=computer.phase==='users'?'users':'desktop';
   diaryCancelRef.current?.();diaryCancelRef.current=null;powerIntentRef.current='restart';
   setStartMenu(false);setShutdownOptions(false);useCh1Session.getState().setShutdownPhase('requested');collectPowerDocuments();
  }
   function requestShutdown(){
    returnPowerPhaseRef.current=computer.phase==='users'?'users':'desktop';
    if (!enteredDesktopRef.current && computer.phase !== 'desktop') {
       // Cancelling the first sign-in is not an ending. Resume at user selection.
       setShutdownOptions(false);
       void returnToTitle();
       return;
     }
    if(computer.phase!=='desktop')useComputerStore.setState({phase:'desktop'});
    diaryCancelRef.current?.();diaryCancelRef.current=null;powerIntentRef.current='off';
   setStartMenu(false);setShutdownOptions(false);
   const session=useCh1Session.getState();if(!session.beginShutdown())return;
   if(session.beginFinalLine()){
    const originalDiary=useVfsStore.getState().files.find(file=>file.id==='diary'&&file.name==='随便写写.txt');
    const existing=originalDiary?useWindowStore.getState().windows.find(item=>item.appId==='notepad'&&item.documentId==='diary'):undefined;
    let targetDocument='shutdown-note';
    if(existing){
     const current=buffers.diary??diaryText;const separator=current.endsWith('\n')?'\n':'\n\n';
     setBuffers(items=>({...items,diary:current+separator+shutdownLine}));setDirtyDocuments(items=>({...items,diary:true}));useWindowStore.getState().setDirty(existing.id,true);useWindowStore.getState().restore(existing.id);useWindowStore.getState().focus(existing.id);targetDocument='diary';
    }else{
     setBuffers(items=>({...items,'shutdown-note':shutdownLine}));setDirtyDocuments(items=>({...items,'shutdown-note':true}));
     useWindowStore.getState().open({id:'notepad-shutdown-note',appId:'notepad',title:'无标题 - '+titleByApp.notepad,bounds:{x:220,y:156,width:500,height:320},dirty:true,documentId:'shutdown-note'});
    }
    session.completeFinalLine();void soundscape.current.typing();session.setShutdownPhase('finalLine');recordEvent('notepad.final_line','anomaly',targetDocument,{text:shutdownLine});
    setFinalLineVisible(true);
    if(clock){
      // Commit the whole line for crash recovery, reveal it while the desktop is inert.
      setFinalReveal({documentId:targetDocument,count:0});
      [120,285,445,715,905,1050,1230].forEach((delay,index)=>{
        shutdownCancelsRef.current.push(clock.schedule(delay,()=>setFinalReveal({documentId:targetDocument,count:index+1})));
      });
      shutdownCancelsRef.current.push(clock.schedule(2450,()=>{setFinalReveal(null);setFinalLineVisible(false);collectPowerDocuments();}));return;
    }
    setFinalLineVisible(false);
   }
   collectPowerDocuments();
  }
   function finishPowerRequest(){
    if(powerIntentRef.current!=='off'){
     audioEngine.stopBus('application');audioEngine.stopBus('diegeticMusic');stopPeriodSounds();
     for(const item of [...useWindowStore.getState().windows])closeNow(item,'system');
     useWindowStore.getState().reset();setShutdownQueue([]);setOoBalloon(null);setOoTrayMenu(false);setNetBalloon(false);setDesktopMenu(null);setTaskbarMenu(null);setVolumePopup(false);hiddenWindowsRef.current=null;notificationCancelRef.current?.();networkNotificationCancelRef.current?.();
     useCh1Session.getState().setShutdownPhase('idle');
     if(powerIntentRef.current==='restart'){recordEvent('system.restart','player');useComputerStore.getState().boot(true);}
     else {recordEvent('system.logoff','player');useComputerStore.getState().logoff();}
    }else beginShutdownSequence();
   }
   function requestLogoff(){
    returnPowerPhaseRef.current='desktop';
    diaryCancelRef.current?.();diaryCancelRef.current=null;powerIntentRef.current='logoff';
    setLogoffOptions(false);setStartMenu(false);useCh1Session.getState().setShutdownPhase('requested');collectPowerDocuments();
   }
  function finishChapter(){
    setShutdownView('title');useCh1Session.getState().setShutdownPhase('ended');recordEvent('shutdown.ended','system');
    const session=useCh1Session.getState();const storyTimeMs=clock?.getStoryTimeMs()??DEFAULT_STORY_START_MS;
    const evening=captureEvening(useVfsStore.getState().files,useComputerStore.getState().oo,{gentle:gentleVideo,captions:audioSubtitles,volumeLevel:masterVolume});
    void archiveCompletedChapter({evening,storyTimeMs,gameTimeMs:storyTimeMs-DEFAULT_STORY_START_MS,chairStage:session.chairStage,chairStage1Observed:session.chairStage1Observed,observedAnomalyIds:session.observedAnomalyIds,diaryReplyPhase:session.diaryReplyPhase,screensaverUsed:session.screensaverUsed,finalLinePhase:session.finalLinePhase,networkConnected:session.networkConnected,nextEventSeq:session.nextEventSeq,events:session.events}).then(()=>{setSavedSnapshot(null);setChapterArchived(true);}).catch(error=>setVfsNotice(error instanceof Error?error.message:'无法归档本章记录。'));
   }
   function beginShutdownSequence(){
   useCh1Session.getState().setShutdownPhase('shuttingDown');setShutdownView('saving');useComputerStore.getState().powerOff();soundscape.current.beginShutdown();
    notificationCancelRef.current?.();setOoBalloon(null);setOoTrayMenu(false);stopPeriodSounds();
    audioEngine.stopBus('application');audioEngine.stopBus('diegeticMusic');audioEngine.stopBus('ui');
   recordEvent('shutdown.committed','player',undefined,{});
   const finish=()=>{audioEngine.stopBus('hardware');audioEngine.stopBus('ui');for(const item of [...useWindowStore.getState().windows])closeNow(item,'system');useWindowStore.getState().reset();useComputerStore.getState().powerOff();setShutdownView('black');const c=clock;if(!c){finishChapter();return;}
    shutdownCancelsRef.current.push(c.schedule(2000,()=>{setShutdownView('breath');void soundscape.current.breath().then(duration=>{shutdownCancelsRef.current.push(c.schedule(duration*1000+1000,finishChapter));});}));
   };
   if(!clock){finish();return;}
   shutdownCancelsRef.current.push(clock.schedule(1000,()=>{setShutdownView('closing');void playXpSound('shutdown',0.5);}));
   void getXpSoundDuration('shutdown').then(duration=>{shutdownCancelsRef.current.push(clock.schedule(Math.max(1900,1000+duration*1000),finish));});
  }
  function advanceShutdownQueue(){
   const next=shutdownQueue.slice(1);setShutdownQueue(next);
   if(next.length===0)finishPowerRequest();else useCh1Session.getState().setShutdownPhase('confirmDocuments');
  }
  async function answerShutdown(choice:'save'|'discard'|'cancel'){
   if(choice==='cancel'){recordEvent('shutdown.cancelled','player',undefined,{intent:powerIntentRef.current});setDialog(null);setShutdownQueue([]);setShutdownView('none');useCh1Session.getState().setShutdownPhase('idle');if(returnPowerPhaseRef.current==='users')useComputerStore.setState({phase:'users'});return;}
   const windowId=shutdownQueue[0];const item=useWindowStore.getState().windows.find(window=>window.id===windowId);
   if(!item){advanceShutdownQueue();return;}
   const documentId=item.documentId;
   if(choice==='save'&&documentId){const saved=await saveDocument(documentId);if(!saved){offerDocumentSaveAs(item.id,documentId,'shutdown');return;}}
   if(choice==='discard'&&documentId){discardDocument(documentId);closeNow(item);recordEvent('document.discarded','player',documentId,{fileName:item.title});}
   setDialog(null);advanceShutdownQueue();
  }
function openWindowForShortcut(appId:string,path=''){
  const shortcut=desktopShortcuts.find((item)=>item.appId===appId&&('path' in item?item.path:'')===path);
  if(shortcut)openDesktopShortcut(shortcut);else openApp(appId,undefined,path);
 }
 function navigateExplorer(windowId:string,path:string){const directory=useVfsStore.getState().files.find(file=>file.kind==='directory'&&file.path===path);if(directory)explorerDirectoryIdsRef.current.set(windowId,directory.id);else explorerDirectoryIdsRef.current.delete(windowId);setExplorerPaths(paths=>({...paths,[windowId]:path}));}
  async function createTextInExplorer(windowId:string){
  const path=explorerPaths[windowId]??'';const parent=useVfsStore.getState().files.find((file)=>file.kind==='directory'&&file.path===path);const parentId=path?parent?.id:useVfsStore.getState().service?.rootId;
  if(!parentId){setVfsNotice('虚拟文件系统尚未就绪。');return;}
  try{const file=await createVfsText(parentId,'新建文本文档.txt');recordEvent('file.created','player',file.id,{fileName:file.name});openApp('notepad',file);}catch(error){setVfsNotice(error instanceof Error?error.message:'无法创建文件。');}
 }
 async function createFolderInExplorer(windowId:string){const path=explorerPaths[windowId]??'';const parent=useVfsStore.getState().files.find((file)=>file.kind==='directory'&&file.path===path);const parentId=path?parent?.id:useVfsStore.getState().service?.rootId;if(!parentId){setVfsNotice('虚拟文件系统尚未就绪。');return;}const siblings=useVfsStore.getState().files.filter((file)=>file.path.includes('/')?file.path.slice(0,file.path.lastIndexOf('/'))===path:path==='').map((file)=>file.name.toLowerCase());let name='新建文件夹';let index=2;while(siblings.includes(name.toLowerCase())){name='新建文件夹 ('+index+')';index++;}try{const folder=await createVfsDirectory(parentId,name);recordEvent('folder.created','player',folder.id,{name:folder.name});}catch(error){setVfsNotice(error instanceof Error?error.message:'无法创建文件夹。')}}
 async function dropVirtualFile(sourceId:string,directoryId:string,operation:'move'|'copy'){try{if(operation==='copy')await copyVfsFiles([sourceId]);else await cutVfsFiles([sourceId]);await pasteVfsFiles(directoryId);recordEvent(operation==='copy'?'file.dropped_copy':'file.dropped_move','player',sourceId,{directoryId});}catch(error){setVfsNotice(error instanceof Error?error.message:'无法拖放此文件。')}}
 async function pasteToDirectory(directoryId:string){if(!directoryId){setVfsNotice('虚拟文件系统尚未就绪。');return;}try{await pasteVfsFiles(directoryId);recordEvent('file.pasted','player',directoryId);}catch(error){setVfsNotice(error instanceof Error?error.message:'无法粘贴文件。')}}
 async function pasteInExplorer(windowId:string){const path=explorerPaths[windowId]??'';const parent=useVfsStore.getState().files.find((file)=>file.kind==='directory'&&file.path===path);const directoryId=path?parent?.id:useVfsStore.getState().service?.rootId;if(!directoryId){setVfsNotice('虚拟文件系统尚未就绪。');return;}await pasteToDirectory(directoryId);}
 async function resolveDelete(accept:boolean){
  if(!dialog)return;
  if(dialog.kind==='delete'&&accept){try{await deleteVfsFile(dialog.file.id);void playXpSound('recycle',0.4);recordEvent('file.deleted','player',dialog.file.id,{fileName:dialog.file.name});}catch(error){setVfsNotice(error instanceof Error?error.message:'删除失败。');}}
  if(dialog.kind==='clearTrash'&&accept){try{await clearVfsTrash();recordEvent('recycle_bin.cleared','player');}catch(error){setVfsNotice(error instanceof Error?error.message:'清空回收站失败。');}}
  setDialog(null);
 }
 async function confirmRestore(file:GameFile){try{await restoreVfsFile(file.id);recordEvent('file.restored','player',file.id,{fileName:file.name});}catch(error){setVfsNotice(error instanceof Error?error.message:'无法还原文件。');}}
 async function confirmPermanentDelete(file:GameFile){try{await permanentlyDeleteVfsFile(file.id);recordEvent('file.permanently_deleted','player',file.id,{fileName:file.name});}catch(error){setVfsNotice(error instanceof Error?error.message:'无法彻底删除文件。');}}
 function updateBuffer(windowId:string,documentId:string,value:string){updateEditor(windowId,documentId,value);}
 function assetSource(file:GameFile|undefined,windowId:string):string|undefined{
  if(!file)return undefined;
  if(file.assetId==='prop.chair.ch01.stage1')return imageStages[windowId]===1?CHAIR_STAGE_1_URL:CHAIR_STAGE_2_URL;
  return virtualAudioUrls[file.id];
 }
   function navigateImage(item:WindowState,direction:-1|1){
   const current=useVfsStore.getState().files.find((entry)=>entry.id===item.documentId)??imageSnapshots[item.id]?.file;if(!current)return;
   const parent=current.path.includes('/')?current.path.slice(0,current.path.lastIndexOf('/')):'';
   const images=useVfsStore.getState().files.filter((entry)=>entry.kind==='file'&&entry.mime?.startsWith('image/')&&(entry.path.includes('/')?entry.path.slice(0,entry.path.lastIndexOf('/')):'')===parent).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
   if(images.length<2)return;const currentIndex=images.findIndex((entry)=>entry.id===current.id);const target=images[(currentIndex+direction+images.length)%images.length];if(!target)return;
   if(imageStages[item.id]!==undefined){useCh1Session.getState().endChairObservation(item.id);setImageStages((stages)=>{const next={...stages};delete next[item.id];return next;});}
   if(target.assetId==='prop.chair.ch01.stage1'){const stage=useCh1Session.getState().beginChairObservation(item.id);setImageStages((stages)=>({...stages,[item.id]:stage}));recordEvent('chair.observed','player',target.id,{stage});}
   pinImage(item.id,target);useWindowStore.getState().setDocument(item.id,target.id,target.name+' - '+zhDesktop.imageViewer);recordEvent('image.navigated','player',target.id,{direction});
  }
  function renderWindowContent(item:WindowState,finalPhase:string):ReactNode{
  const file=(item.documentId?useVfsStore.getState().files.find((entry)=>entry.id===item.documentId):undefined)??(item.appId==='sound-recorder'?recordingSnapshots[item.id]?.file:undefined);
  if(item.appId==='computer')return <MyComputer volumeInfo={volumeInfo} onOpenDrive={()=>openApp('explorer',undefined,'')} onOpenDocs={()=>openApp('explorer',undefined,'我的文档')} onOpenPictures={()=>openDirectoryById('pictures')} onOpenRecycle={()=>openApp('recycle-bin')}/>;
  if(item.appId==='explorer'){
   const path=explorerPaths[item.id]??'';const currentDirectoryId=(path?vfsFiles.find((file)=>file.kind==='directory'&&file.path===path)?.id:useVfsStore.getState().service?.rootId)??'';
   return <Explorer currentPath={path} currentDirectoryId={currentDirectoryId} items={vfsFiles} onNavigate={(next)=>navigateExplorer(item.id,next)} onOpen={openFile} onCreateText={()=>void createTextInExplorer(item.id)} onCreateFolder={()=>void createFolderInExplorer(item.id)} onDelete={(entry)=>setDialog({kind:'delete',file:entry})} onRename={(entry,name)=>void renameVirtualFile(entry,name)} onProperties={(entry)=>setDialog({kind:'properties',file:entry})} onCopy={(entry)=>void copyVfsFiles([entry.id]).then(()=>recordEvent('file.copied','player',entry.id,{name:entry.name})).catch((error)=>setVfsNotice(error instanceof Error?error.message:'复制失败。'))} onCut={(entry)=>void cutVfsFiles([entry.id]).then(()=>recordEvent('file.cut','player',entry.id,{name:entry.name})).catch((error)=>setVfsNotice(error instanceof Error?error.message:'剪切失败。'))} onPaste={()=>void pasteInExplorer(item.id)} onDropFile={(sourceId,directoryId,operation)=>void dropVirtualFile(sourceId,directoryId,operation)}/>;
  }
  if(item.appId==='notepad'){
   const docId=item.documentId??'shutdown-note';const currentFile=file;const value=buffers[docId]??currentFile?.content??'';const dirty=dirtyDocuments[docId]??item.dirty;
   const ending=finalReveal?.documentId===docId;
   const replying=docId==='diary'&&diaryPhase==='started';
   const shown=ending?value.slice(0,value.length-shutdownLine.length+finalReveal.count):value;
   const reveal=docId==='diary'?(finalPhase==='completed'?'finalLine':replying||diaryPhase==='completed'?'reply':undefined):docId==='shutdown-note'?'finalLine':undefined;
   return <Notepad key={docId} externalGroup={ending||replying?reveal:undefined} revealEnd={reveal} fileName={currentFile?.name??'无标题'} onNew={openUntitledNotepad} onOpen={()=>setDialog({kind:'openText',windowId:item.id,directory:filePathParent(file)||'我的文档'})} value={shown} dirty={dirty} onChange={(next)=>updateBuffer(item.id,docId,next)} onSave={()=>{if(currentFile)void saveDocument(docId);else askSaveAs(item.id,docId,'normal')}} onSaveAs={()=>askSaveAs(item.id,docId,'normal')}/>;
  }
  if(item.appId==='image-viewer'){const snapshot=imageSnapshots[item.id];const imageFile=snapshot?.file??file;return <ImageViewer key={imageFile?.id??item.id} fileName={imageFile?.name??item.title} src={imageFile?.assetId==='prop.chair.ch01.stage1'?assetSource(imageFile,item.id):undefined} image={snapshot?.blob} onPrevious={()=>navigateImage(item,-1)} onNext={()=>navigateImage(item,1)}/>;}
   if(item.appId==='oo-login')return <OoLogin onOpenBroadband={()=>openApp('broadband')} state={computer.oo} connected={computer.network.phase==='connected'} onLogin={password=>useComputerStore.getState().loginOo(password)} onCancel={()=>useComputerStore.getState().cancelOoLogin()} onSettings={patch=>useComputerStore.getState().setOoSettings(patch)} onOpenCredentials={openCredentials}/>;
   if(item.appId==='oo-main')return <OoMainPanel groupMembers={CH1_CLASS_MEMBERS} state={computer.oo} onOpenChat={openOoChat} onSignOut={signOutOo} onExit={exitOo} onPresenceChange={presence=>useComputerStore.getState().setPresence(presence)} onSettings={patch=>useComputerStore.getState().setOoSettings(patch)} onOpenCredentials={openCredentials}/>;
   if(item.appId==='oo'){
     const conversationId:OoConversationId=item.documentId==='qq-class-3'?'class-3':'akai';
     const photosDirectory=vfsFiles.find(entry=>entry.id==='graduation-folder')?.path ?? desktopDirectory?.path ?? '';
     const camera=computer.oo.camera;
     const active=focusedId===item.id&&item.mode!=='minimized'&&!desktopBlocked;
     const panel=conversationId==='akai'&&camera&&camera.mode!=='closed'&&clock ?
       <CameraFeed clock={clock} active={active&&!menuShowing} editSerial={videoEdit.current} sound={name=>void soundscape.current.key(name)} echo={computer.cameraEcho} camera={camera} gentle={gentleVideo} subtitles={audioSubtitles} action={cameraCommand} progress={computer.cameraProgress}/> : null;
     return <OOChat archive={pastChats} onOpenAkai={()=>openOoChat('akai')} groupMembers={CH1_CLASS_MEMBERS} key={conversationId} conversationId={conversationId} storyTimeMs={clock?.getStoryTimeMs()??DEFAULT_STORY_START_MS} text={vfsFiles.find(file=>file.id==='chat-log')?.content??''} state={computer.oo} active={active}
       videoPanel={panel} onCamera={cameraCommand} onStill={()=>void handleStill()} savingStill={savingStill} stillFile={vfsFiles.find(file=>file.id===camera?.fileId)?.name}
       onDraftChange={(value,edited)=>{if(edited)videoEdit.current++;useComputerStore.getState().setDraft(value,conversationId);}} onSend={()=>useComputerStore.getState().sendMessage(conversationId)} onRead={()=>useComputerStore.getState().readMessages(conversationId)} onClose={()=>requestClose(item)}
       onChooseFile={picturesOnly=>{
         const conversation=computer.oo.story;
         const discussAudio=conversation?.observedEvents?.some(event=>['practice-played','unknown-played','recording-chat-landed','recording-asked'].includes(event))||conversation?.attachmentSentAt['short-recording']!==undefined||conversation?.attachmentSentAt.practice!==undefined;
         const folder=!picturesOnly&&discussAudio?vfsFiles.find(entry=>entry.id==='english-folder')?.path:undefined;
         setDialog({kind:picturesOnly?'sendImage':'sendFile',windowId:item.id,directory:folder??photosDirectory});
       }} onDropFile={fileId=>void sendQqFile(fileId)} onCancelTransfer={messageId=>useComputerStore.getState().cancelAttachment(messageId)}/>;
   }
   if(item.appId==='network-connections')return <NetworkConnections network={computer.network} onOpenConnection={()=>openApp('broadband')} onProperties={()=>openApp('connection-properties')}/>;
   if(item.appId==='broadband'||item.appId==='connection-properties')return <Broadband network={computer.network} view={item.appId==='connection-properties'?'properties':computer.network.phase==='connected'?'status':'credentials'} durationSeconds={Math.max(0,Math.floor(((clock?.getStoryTimeMs()??0)-(computer.network.connectedAt??clock?.getStoryTimeMs()??0))/1000))} onCredentialsChange={patch=>useComputerStore.getState().setNetworkCredentials(patch)} onConnect={password=>useComputerStore.getState().connect(password)} onCancel={()=>{const busy=['dialing','authenticating','registering'].includes(useComputerStore.getState().network.phase);useComputerStore.getState().cancelConnect();if(!busy)closeNow(item);}} onDisconnect={()=>useComputerStore.getState().disconnect()} onClose={()=>requestClose(item)} onProperties={()=>openApp('connection-properties')} onBack={()=>requestClose(item)}/>;
   if(item.appId==='control-panel')return <ControlPanel onOpen={app=>openApp(app)}/>;
   if(item.appId==='display-properties')return <DisplayProperties settings={computer.display} onApply={patch=>useComputerStore.getState().setDisplay(patch)} onClose={()=>requestClose(item)}/>;
   if(item.appId==='task-manager')return <TaskManager windows={windows} networkConnected={computer.network.phase==='connected'} ooRunning={computer.oo.phase!=='stopped'} onSwitch={id=>{useWindowStore.getState().restore(id);useWindowStore.getState().focus(id);}} onEndTask={id=>{if(id==='oo-process'){exitOo();return;}const target=windows.find(window=>window.id===id);if(target)requestClose(target);}}/>;
   if(item.appId==='system-properties')return <SystemProperties onClose={()=>requestClose(item)}/>;
   if(item.appId==='date-time')return <DateTimeProperties storyTimeMs={(clock?.getStoryTimeMs()??DEFAULT_STORY_START_MS)+computer.display.clockOffsetMs} onApply={date=>useComputerStore.getState().setDisplay({clockOffsetMs:date.getTime()-(clock?.getStoryTimeMs()??DEFAULT_STORY_START_MS)})} onClose={()=>requestClose(item)}/>;
   if(item.appId==='volume-control')return <div className="xp-volume-control"><div className="app-menu-bar"><span>选项(O)</span></div><fieldset><legend>主音量</legend><span>平衡</span><input aria-label="平衡" type="range" min="-1" max="1" step="0.1" defaultValue="0" disabled/><span>音量</span><input aria-label="主音量" type="range" min="0" max="1" step="0.01" value={masterVolume} onChange={event=>setMasterVolume(Number(event.target.value))}/><label><input type="checkbox" checked={masterVolume===0} onChange={event=>setMasterVolume(event.target.checked?0:0.8)}/>全部静音</label></fieldset></div>;
  if(item.appId==='sound-recorder')return <SoundRecorder key={file?.id??item.id} fileName={file?.name??'口语练习.wav'} src={assetSource(file,item.id)} original={recordingSnapshots[item.id]?.blob} onOpen={()=>setDialog({kind:'openAudio',windowId:item.id,directory:filePathParent(file)||'桌面/英语录音'})} audioSubtitlesEnabled={audioSubtitles} subtitles={file&&!audioBuffers[file.id]&&audioSubtitleCues[file.id]?.revision===(file.revision??0)?audioSubtitleCues[file.id].cues:undefined} edited={file?audioBuffers[file.id]:undefined} dirty={file?Boolean(dirtyDocuments[file.id]):false} onChange={(blob)=>{if(file)updateAudioBuffer(item.id,file.id,blob);}} onPlayback={()=>{
    const original=!!file&&!audioBuffers[file.id]&&(file.revision===1||audioSubtitleCues[file.id]?.revision===file.revision);
    recordEvent('audio.played','player',file?.id,{fileName:file?.name??item.title,original});
    if(original&&file?.assetId==='ch01.audio.unknown')useCh1Session.getState().markAnomalySeen('recording.unknown');
  }} inspectAudio={locateCough} onAudition={(start,end,duration)=>{
    if(!file || !['practice-recording','unknown-recording'].includes(file.id))return;
    const origin=file.id==='practice-recording'?'practice':'unknown';
    const oo=useComputerStore.getState();
    const inspected=end-start>1.1 || duration<4;
    oo.noteStoryEvent('cough-'+origin);
    if(inspected)oo.noteStoryEvent('cough-examined');
    const observations=useComputerStore.getState().oo.story?.observedEvents;
    recordEvent('audio.fragment_listened','player',file.id,{start,end,duration,inspected});
    if(['cough-practice','cough-unknown','cough-examined'].every(event=>observations?.includes(event))&&!observations?.includes('cough-matched')){
      oo.noteStoryEvent('cough-matched');recordEvent('audio.fragments_compared','player',file.id);
    }
  }} onStop={()=>recordEvent('audio.stopped','player',file?.id)} onSave={async()=>{if(file&&!await saveDocument(file.id))offerDocumentSaveAs(item.id,file.id,'normal');}} onSaveAs={(blob)=>askAudioSaveAs(item.id,file?.id??item.documentId??'audio',blob,file?.name??'口语练习.wav')}/>;
  if(item.appId==='media-player'){
   const tracks:MediaTrack[]=vfsFiles.filter((entry)=>entry.kind==='file'&&entry.mime?.startsWith('audio/')).map((entry)=>({id:entry.id,name:entry.name,music:entry.appId==='media-player' && entry.mime==='audio/mpeg',src:assetSource(entry,item.id),attribution:entry.assetId?getRuntimeAsset(entry.assetId)?.attribution:undefined}));
   return <WindowsMediaPlayer tracks={tracks} initialTrackId={item.documentId} onPlay={(track,actor)=>{
     const source=vfsFiles.find(entry=>entry.id===track.id);
     const original=!!source&&(source.revision===1||audioSubtitleCues[source.id]?.revision===source.revision);
     recordEvent('audio.played',actor,track.id,{fileName:track.name,original});
     if(actor==='player'&&original&&source?.assetId==='ch01.audio.unknown')useCh1Session.getState().markAnomalySeen('recording.unknown');
   }}/>;
  }
  if(item.appId==='minesweeper' && clock)return <MinesweeperView clock={clock} progress={mineProgress}/>;
  if(item.appId==='recycle-bin')return <RecycleBin items={vfsTrash} onRestore={(entry)=>void confirmRestore(entry)} onDelete={(entry)=>void confirmPermanentDelete(entry)} onClear={()=>setDialog({kind:'clearTrash'})}/>;
  return <div className="empty-app">{item.title}</div>;
 }

 useEffect(() => {
    if (!clock || !started || protectedActivity || screenSaverUsed || !anomalyIds.length || (computer.oo.camera?.mode ?? 'closed') !== 'closed') return;
   const stage = stageRef.current;
   if (!stage) return;
   const protectedApp = () => {
     const current = useWindowStore.getState();
     const app = current.windows.find(item => item.id === current.focusedId)?.appId;
     return app === 'notepad' || app === 'sound-recorder' || app === 'image-viewer';
   };
   if (protectedApp()) return;
   let cancel: (() => void) | undefined;
   const arm = () => {
     cancel?.();
     cancel = clock.schedule(18000 + Math.random() * 12000, () => {
       const session = useCh1Session.getState();
       if (!document.hasFocus() || composingRef.current || !deliveryGuardRef.current || protectedApp()
           || clock.getIdleMs() < 18000 || session.shutdownPhase !== 'idle'
           || stage.querySelector('.app-menu-dropdown, [data-oo-popup], [role="dialog"]')
           || [...stage.querySelectorAll('audio')].some(audio => !audio.paused && !audio.ended)) {
         arm();
         return;
       }
       if (!session.consumeScreensaver()) return;
       const chair = session.beginChairObservation('screensaver');
       setScreensaverStage(chair);
       setScreenSaver(true);
       recordEvent('screensaver.started','anomaly',undefined,{stage: chair});
     });
   };
   arm();
   const unsubscribe = clock.onInput(arm);
   stage.addEventListener('pause', arm, true);
   stage.addEventListener('ended', arm, true);
   return () => {
     unsubscribe(); cancel?.();
     stage.removeEventListener('pause', arm, true);
     stage.removeEventListener('ended', arm, true);
   };
 }, [clock,started,protectedActivity,screenSaverUsed,anomalyIds.length,focusedId,recordEvent,computer.oo.camera?.mode]);

 const keyboardHandlers=useRef({saveDocument,askSaveAs,requestClose,openApp,modalActive:Boolean(dialog||vfsNotice||runOpen||logoffOptions||shutdownQueue.length||shutdownOptions||pauseMenu||finalLineVisible||shutdownView!=='none')});
 keyboardHandlers.current={saveDocument,askSaveAs,requestClose,openApp,modalActive:Boolean(dialog||vfsNotice||runOpen||logoffOptions||shutdownQueue.length||shutdownOptions||pauseMenu||finalLineVisible||shutdownView!=='none')};
 useEffect(()=>{
  if(!started)return;
  function keyDown(event:KeyboardEvent){
    if(event.defaultPrevented)return;
    if(screenSaver){event.preventDefault();event.stopPropagation();dismissScreensaver();return;}
    if(event.isComposing)return;
    if(keyboardHandlers.current.modalActive){if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s')event.preventDefault();return;}
    const system=useComputerStore.getState();
    if(system.phase==='standby'){event.preventDefault();system.wake();return;}
    if(system.phase!=='desktop'&&event.key!=='Escape')return;
     if(event.ctrlKey&&event.shiftKey&&event.key==='Escape'){event.preventDefault();keyboardHandlers.current.openApp('task-manager');return;}
    if(event.altKey&&event.key==='Tab'){event.preventDefault();const state=useWindowStore.getState();const list=[...state.windows].filter(window=>window.appId!=='oo-main').sort((a,b)=>b.zIndex-a.zIndex);const current=list.findIndex(window=>window.id===state.focusedId);const next=list[(current+1)%list.length];if(next){state.restore(next.id);state.focus(next.id);}return;}
    if(event.metaKey&&event.key.toLowerCase()==='r'){event.preventDefault();setRunOpen(true);return;}
   if(event.ctrlKey&&event.key==='Escape'){event.preventDefault();setStartMenu(open=>!open);return;}
    if(event.key==='Escape'&&document.querySelector('.start-menu,.volume-popup,.desktop-context-menu,.taskbar-context-menu,.oo-tray-menu')){event.preventDefault();setStartMenu(false);setVolumePopup(false);setDesktopMenu(null);setTaskbarMenu(null);setOoTrayMenu(false);return;}
    if(event.key==='Escape'){event.preventDefault();setStartMenu(false);setPauseMenu((open)=>{if(open){clock?.resume();return false;}clock?.pause();return true;});return;}
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
    const focused=useWindowStore.getState().windows.find((item)=>item.id===useWindowStore.getState().focusedId);
    if(focused?.appId==='notepad'&&focused.documentId){event.preventDefault();void keyboardHandlers.current.saveDocument(focused.documentId).then((saved)=>{if(!saved)keyboardHandlers.current.askSaveAs(focused.id,focused.documentId!,'normal')});}
   }
   if(event.altKey&&event.key==='F4'){const focused=useWindowStore.getState().windows.find((item)=>item.id===useWindowStore.getState().focusedId);if(focused){event.preventDefault();keyboardHandlers.current.requestClose(focused);}}
  }
  window.addEventListener('keydown',keyDown);return()=>window.removeEventListener('keydown',keyDown);
 },[started,screenSaver,clock]);

  const closeTargetWindow=dialog?.kind==='close'?useWindowStore.getState().windows.find((item)=>item.id===dialog.windowId):undefined;
  const closeTargetName=dialog?.kind==='close'?(useVfsStore.getState().files.find((file)=>file.id===dialog.documentId)?.name??recordingSnapshots[dialog.windowId]?.file.name??'无标题'):'无标题';
  const shutdownTargetWindow=shutdownQueue.length>0?useWindowStore.getState().windows.find((item)=>item.id===shutdownQueue[0]):undefined;
  const shutdownTargetName=shutdownTargetWindow?((shutdownTargetWindow.documentId?useVfsStore.getState().files.find((file)=>file.id===shutdownTargetWindow.documentId)?.name:undefined)??recordingSnapshots[shutdownTargetWindow.id]?.file.name??shutdownTargetWindow.title.replace(/ - (记事本|录音机)$/,'')??'无标题'):'无标题';
  const wallpaperUrl=getRuntimeAssetUrl('theme.xp.wallpaper.bliss');
  const trashHasItems=vfsTrash.length>0;
    const finalLinePhase=useCh1Session(state=>state.finalLinePhase);
  useModalLayer(stageRef,modalKey);
  const viewportStyle={width:1024*desktopScale,height:768*desktopScale};
  const transformStyle={transform:`scale(${desktopScale})`};
  const userImage=new URL('assets/themes/xp/user-chenmo.png',document.baseURI).toString();
     if(!started)return <main className="launch-screen"><div className="desktop-viewport" style={viewportStyle}><div style={{...transformStyle,transformOrigin:'top left'}}><EveningOpening loading={loadingSave} error={launchError} savedTime={savedSnapshot?.storyTimeMs} onStart={()=>void beginGame(false)} onContinue={()=>void beginGame(true)}/></div></div></main>;
 return <main className="outer-stage"><div className="desktop-viewport" style={viewportStyle}><section ref={stageRef} className="xp-stage" style={transformStyle} aria-label="Windows XP 桌面" onPointerDownCapture={event=>{const target=event.target as HTMLElement;if(!target.closest('.context-menu,.oo-tray')){setDesktopMenu(null);setDesktopSubmenu(null);setTaskbarMenu(null);setOoTrayMenu(false);}if(!target.closest('.start-menu,.start-button')){setStartMenu(false);setAllPrograms(false);}if(!target.closest('.volume-popup,.tray-volume'))setVolumePopup(false);}} onClick={()=>{setStartMenu(false);setAllPrograms(false);setVolumePopup(false);setDesktopMenu(null);setNetBalloon(false);setOoTrayMenu(false);setTaskbarMenu(null);setSelectedIcon(null);}} onContextMenu={event=>{
    if(desktopBlocked||(event.target as HTMLElement).closest('.xp-window,.taskbar,.start-menu,.modal-shade,.context-menu'))return;
    event.preventDefault();const rect=stageRef.current?.getBoundingClientRect();if(!rect)return;
    setDesktopSubmenu(null);setSelectedIcon(null);setDesktopMenu({x:Math.max(0,Math.min((event.clientX-rect.left)/desktopScale,840)),y:Math.max(0,Math.min((event.clientY-rect.top)/desktopScale,440))});setStartMenu(false);
  }}>
    <div className="desktop-surface" inert={desktopBlocked} onPointerDown={event=>{if(!(event.target as HTMLElement).closest('button'))useWindowStore.setState({focusedId:null});}}>
      <div className="wallpaper-fallback" style={computer.display.background==='bliss'&&wallpaperUrl?{backgroundImage:`url(${wallpaperUrl})`}:{background:computer.display.background==='teal'?'#008080':'#004e98'}}/>
      {vfsReady&&<div style={{visibility:computer.display.showDesktopIcons?'visible':'hidden'}}><DesktopIcons items={desktopItems} selectedId={selectedIcon} positions={iconPositions} alignToGrid={alignIcons} onSelect={selectDesktopIcon} onOpen={openDesktopIcon} onMove={(id,position)=>setIconPositions(current=>({...current,[id]:position}))} onRename={(id,name)=>void renameDesktopIcon(id,name)} onDelete={deleteDesktopIcon} onContextMenu={(id,point)=>{setDesktopSubmenu(null);setDesktopMenu({x:Math.min(point.x,840),y:Math.min(point.y,440),iconId:id});}} renameRequest={iconRenameRequest}/></div>}
    </div>
    {desktopMenu&&!desktopBlocked&&<div className="context-menu desktop-context-menu" style={{left:desktopMenu.x,top:desktopMenu.y}} onClick={event=>event.stopPropagation()}>
      {desktopMenu.iconId?<>
        <button className="context-default" onClick={()=>openDesktopIcon(desktopMenu.iconId!)}>打开(O)</button>
        {desktopMenu.iconId==='recycle'&&<button disabled={!trashHasItems} onClick={()=>{setDesktopMenu(null);setDialog({kind:'clearTrash'});}}>清空回收站(B)</button>}
        {desktopFile(desktopMenu.iconId)&&!protectedDesktopIcons.has(desktopMenu.iconId)&&<><hr/><button onClick={()=>{void copyDesktopIcon(desktopMenu.iconId!,true);setDesktopMenu(null);}}>剪切(T)</button><button onClick={()=>{void copyDesktopIcon(desktopMenu.iconId!);setDesktopMenu(null);}}>复制(C)</button><hr/><button onClick={()=>{deleteDesktopIcon(desktopMenu.iconId!);setDesktopMenu(null);}}>删除(D)</button><button onClick={()=>{setIconRenameRequest({id:desktopMenu.iconId!,token:performance.now()});setDesktopMenu(null);}}>重命名(M)</button></>}
        {desktopMenu.iconId!=='recycle'&&<><hr/><button onClick={()=>desktopIconProperties(desktopMenu.iconId!)}>属性(R)</button></>}
      </>:<>
        <button aria-expanded={desktopSubmenu==='arrange'} onMouseEnter={()=>setDesktopSubmenu('arrange')} onClick={()=>setDesktopSubmenu('arrange')}>排列图标(I)<span className="submenu-arrow">▶</span></button>
        <button onMouseEnter={()=>setDesktopSubmenu(null)} onClick={()=>{setDesktopMenu(null);setSelectedIcon(null);void useVfsStore.getState().refresh();}}>刷新(E)</button><hr/>
        <button disabled={!clipboardMode} onMouseEnter={()=>setDesktopSubmenu(null)} onClick={()=>{setDesktopMenu(null);if(desktopDirectory)void pasteToDirectory(desktopDirectory.id);}}>粘贴(P)</button><hr/>
        <button aria-expanded={desktopSubmenu==='new'} onMouseEnter={()=>setDesktopSubmenu('new')} onClick={()=>setDesktopSubmenu('new')}>新建(N)<span className="submenu-arrow">▶</span></button><hr/>
        <button onMouseEnter={()=>setDesktopSubmenu(null)} onClick={()=>{setDesktopMenu(null);openApp('display-properties');}}>属性(R)</button>
        {desktopSubmenu&&<div className={'context-menu desktop-submenu '+(desktopMenu.x>660?'opens-left':'')} style={{top:desktopSubmenu==='arrange'?0:96}}>
          {desktopSubmenu==='arrange'?<><button onClick={arrangeDesktopIcons}>名称(N)</button><hr/><button onClick={()=>{setAlignIcons(value=>!value);setDesktopMenu(null);}}>{alignIcons?'✓ ':''}对齐到网格(L)</button><button onClick={()=>{useComputerStore.getState().setDisplay({showDesktopIcons:!computer.display.showDesktopIcons});setDesktopMenu(null);}}>{computer.display.showDesktopIcons?'✓ ':''}显示桌面图标(D)</button></>:<><button onClick={()=>void createDesktopItem('folder')}>文件夹(F)</button><hr/><button onClick={()=>void createDesktopItem('text')}>文本文档(T)</button></>}
        </div>}
      </>}
    </div>}
    <div className="desktop-windows">{vfsReady&&windows.map(item=><DesktopWindow key={item.id} item={item} trashFull={trashHasItems} stageRef={stageRef} focused={focusedId===item.id} blocked={desktopBlocked} onFocus={()=>useWindowStore.getState().focus(item.id)} onBounds={bounds=>useWindowStore.getState().updateBounds(item.id,bounds)} onMinimize={()=>useWindowStore.getState().minimize(item.id)} onMaximize={()=>useWindowStore.getState().toggleMaximize(item.id,stageBounds)} onClose={()=>requestClose(item)}>{renderWindowContent(item,finalLinePhase)}</DesktopWindow>)}</div>
    <div className="taskbar" inert={desktopBlocked} onClick={event=>event.stopPropagation()} onContextMenu={event=>{event.preventDefault();event.stopPropagation();const rect=stageRef.current?.getBoundingClientRect();if(rect)setTaskbarMenu({x:Math.min((event.clientX-rect.left)/desktopScale,828),y:500});}}>
      <button className={'start-button '+(startMenu?'open':'')} onClick={()=>{setDesktopMenu(null);setVolumePopup(false);setAllPrograms(false);setStartMenu(open=>!open);}}><span className="start-flag-wrap" aria-hidden="true"><XpIcon name="xp-flag" size={24}/></span><span>{zhDesktop.start}</span></button><div className="taskbar-divider"/>
      <button className="show-desktop-button" title="显示桌面" aria-label="显示桌面" onClick={showDesktop}><XpIcon name="show-desktop" size={16}/></button><div className="task-buttons">{windows.filter(item=>item.appId!=='oo-main').map(item=><button key={item.id} className={'task-button '+(focusedId===item.id&&item.mode!=='minimized'?'active':'')} onContextMenu={event=>{event.preventDefault();event.stopPropagation();const rect=stageRef.current?.getBoundingClientRect();if(rect)setTaskbarMenu({x:Math.min((event.clientX-rect.left)/desktopScale,828),y:570,windowId:item.id});}} onClick={()=>{setStartMenu(false);if(item.mode==='minimized'){useWindowStore.getState().restore(item.id);useWindowStore.getState().focus(item.id);}else if(focusedId===item.id)useWindowStore.getState().minimize(item.id);else useWindowStore.getState().focus(item.id);}}><XpIcon name={iconForApp(item.appId,trashHasItems)} size={16}/><span>{item.title}{item.dirty?' *':''}</span></button>)}</div>
       <div className="tray">{computer.oo.phase!=='stopped'&&<button className={'oo-tray '+(computer.oo.unread?'unread ':'')+(computer.oo.phase!=='online'?'offline':'')} aria-label={computer.oo.unread?'QQ：'+computer.oo.unread+' 条未读消息':'QQ'} title={computer.oo.unread?'QQ：'+computer.oo.unread+' 条未读消息':'QQ 2008'} onClick={()=>{setOoTrayMenu(open=>!open);setVolumePopup(false);}} onDoubleClick={()=>{setOoTrayMenu(false);if(computer.oo.unread)openUnreadOo();else openOo();}} onContextMenu={event=>{event.preventDefault();event.stopPropagation();setOoTrayMenu(open=>!open);}}><XpIcon name="oo" size={16}/></button>}<button className="tray-status" title={computer.network.phase==='connected'?'宽带连接：已连接，100.0 Mbps':'宽带连接：已断开'} onClick={()=>{openApp('broadband');setVolumePopup(false);}} onDoubleClick={()=>openApp('broadband')}><XpIcon name={computer.network.phase==='connected'?'tray-network-connected':'tray-network-off'} size={16}/></button><button className="tray-volume" title="音量" onClick={()=>{setVolumePopup(open=>!open);setNetBalloon(false);setStartMenu(false);}} onDoubleClick={()=>openApp('volume-control')}><XpIcon name="tray-volume" size={16}/></button><button className="tray-clock" title={storyLongDate} onDoubleClick={()=>openApp('date-time')}>{storyDate}</button></div>
       {netBalloon&&<div className="xp-balloon" role="status" onClick={()=>setNetBalloon(false)}><strong>宽带连接 现在已连接</strong><p>速度：100.0 Mbps</p></div>}
       {ooTrayMenu&&<div className="context-menu oo-tray-menu"><button onClick={()=>{setOoTrayMenu(false);openOo();}}>打开主面板</button><button disabled={!computer.oo.unread} onClick={()=>{setOoTrayMenu(false);openUnreadOo();}}>查看消息</button><hr/>{(['class-3','akai'] as const).map(id=><button key={id} onClick={()=>openOoChat(id)}>{id==='class-3'?'高三（3）班':ooAuthorName('akai')}{getOoConversation(computer.oo,id).unread?'（'+getOoConversation(computer.oo,id).unread+'）':''}</button>)}<hr/><button onClick={()=>{setOoTrayMenu(false);signOutOo();}}>注销</button><button onClick={()=>{setOoTrayMenu(false);exitOo();}}>退出</button></div>}
       {ooBalloon&&!desktopBlocked&&getOoConversation(computer.oo,ooBalloon.conversationId).unread>0&&<div className="oo-message-balloon" role="status" data-conversation-id={ooBalloon.conversationId}><header><XpIcon name="oo" size={16}/><strong>QQ 消息提示</strong><button aria-label="关闭消息提示" onClick={()=>setOoBalloon(null)}/></header><button className="oo-balloon-message" onClick={()=>openOoChat(ooBalloon.conversationId)}><strong>{ooBalloon.conversationId==='class-3'?'高三（3）班 · ':''}{ooBalloon.author}</strong><span>{ooBalloon.text}</span></button><footer><button onClick={()=>openOoChat(ooBalloon.conversationId)}>查看消息</button><button onClick={()=>setOoBalloon(null)}>忽略</button></footer></div>}
      {volumePopup&&<div className="volume-popup" role="dialog" aria-label="音量"><span>音量</span><input aria-label="音量" type="range" min="0" max="1" step="0.01" value={masterVolume} onChange={event=>setMasterVolume(Number(event.target.value))}/><label><input type="checkbox" checked={masterVolume===0} onChange={event=>setMasterVolume(event.target.checked?0:0.8)}/>静音</label></div>}
    </div>
    {startMenu&&!desktopBlocked&&<div className="start-menu" onClick={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setStartMenu(false);}}}>
      <header><span className="user-avatar"><img src={userImage} alt=""/></span><b>陈默</b></header><div className="start-orange-bar"/>
      <div className="start-columns"><div className="start-left-col">
        <button onClick={()=>{setStartMenu(false);openApp('oo');}}><XpIcon name="oo" size={32}/><span><strong>QQ 2008</strong><small>即时通信</small></span></button>
        <button onClick={()=>{setStartMenu(false);openApp('notepad',vfsFiles.find(file=>file.id==='diary'));}}><XpIcon name="notepad" size={32}/><span><strong>记事本</strong><small>{vfsFiles.find(file=>file.id==='diary')?.name ?? '新建文本文档'}</small></span></button><hr/>
        <button onClick={()=>{setStartMenu(false);openApp('media-player');}}><XpIcon name="wmp" size={32}/><span>Windows Media Player</span></button>
        <button onClick={()=>{setStartMenu(false);openApp('sound-recorder',vfsFiles.find(file=>file.id==='practice-recording'));}}><XpIcon name="recorder" size={32}/><span>录音机</span></button>
        <button onClick={()=>{setStartMenu(false);openApp('minesweeper');}}><XpIcon name="minesweeper" size={32}/><span>扫雷</span></button>
        <div className="start-all-programs" onMouseEnter={()=>setAllPrograms(true)}><button aria-expanded={allPrograms} onClick={()=>setAllPrograms(open=>!open)}><span>所有程序(P)</span><span className="start-green-arrow" aria-hidden="true">▶</span></button>{allPrograms&&<div className="start-programs-menu">{[{app:'notepad',icon:'notepad',label:'记事本'},{app:'sound-recorder',icon:'recorder',label:'录音机'},{app:'media-player',icon:'wmp',label:'Windows Media Player'},{app:'minesweeper',icon:'minesweeper',label:'扫雷'},{app:'oo',icon:'oo',label:'QQ 2008'}].map(program=><button key={program.app} onClick={()=>{setStartMenu(false);openApp(program.app,program.app==='sound-recorder'?vfsFiles.find(file=>file.id==='practice-recording'):undefined);}}><XpIcon name={iconForApp(program.app)} size={16}/><span>{program.label}</span></button>)}</div>}</div>
      </div><div className="start-right-col">
         <div className="start-recent" onMouseEnter={()=>setRecentOpen(true)} onMouseLeave={()=>setRecentOpen(false)}><button onClick={()=>setRecentOpen(true)} aria-expanded={recentOpen}><XpIcon name="documents" size={24}/><span>最近的文档</span><span>▶</span></button>{recentOpen&&<div className="context-menu start-recent-menu">{recentFiles.map(file=><button key={file.id} onClick={()=>{setRecentOpen(false);setStartMenu(false);openFile(file);}}><XpIcon name={iconForFile(file.kind,file.mime,file.appId,file.path)} size={16}/><span>{file.name}</span></button>)}{recentFiles.length===0&&<button disabled>（空）</button>}</div>}</div>
        <button onClick={()=>{setStartMenu(false);openWindowForShortcut('explorer','我的文档');}}><XpIcon name="documents" size={24}/><span>我的文档</span></button>
        <button onClick={()=>{setStartMenu(false);openDirectoryById('pictures');}}><XpIcon name="folder-pictures" size={24}/><span>我的图片</span></button>
        <button onClick={()=>{setStartMenu(false);openDirectoryById('music-folder');}}><XpIcon name="folder-music" size={24}/><span>本地音乐</span></button>
        <button onClick={()=>{setStartMenu(false);openApp('computer');}}><XpIcon name="computer" size={24}/><span>我的电脑</span></button><hr/>
        <button onClick={()=>{setStartMenu(false);openDirectoryById('review-folder');}}><XpIcon name="folder" size={24}/><span>高考复习</span></button>
        <button onClick={()=>{setStartMenu(false);openDirectoryById('graduation-folder');}}><XpIcon name="folder-pictures" size={24}/><span>毕业照片</span></button>
        <button onClick={()=>{setStartMenu(false);openDirectoryById('english-folder');}}><XpIcon name="folder-audio" size={24}/><span>英语录音</span></button>
        <hr/><button onClick={()=>{setStartMenu(false);openApp('control-panel');}}><XpIcon name="control-panel" size={24}/><span>控制面板</span></button><button onClick={()=>{setStartMenu(false);openApp('network-connections');}}><XpIcon name="network" size={24}/><span>连接到</span></button><button onClick={()=>{setStartMenu(false);setRunOpen(true);setRunError(undefined);}}><XpIcon name="run" size={24}/><span>运行(R)…</span></button>
      </div></div><footer><button onClick={()=>{setStartMenu(false);setLogoffOptions(true);}}><XpIcon name="logoff" size={24}/><span>注销</span></button><button onClick={()=>{setStartMenu(false);setShutdownOptions(true);}}><XpIcon name="shutdown" size={24}/><span>关闭计算机</span></button></footer>
    </div>}
    {shutdownOptions&&<PowerDialog onChoice={choice=>{setShutdownOptions(false);if(choice==='off')requestShutdown();else if(choice==='standby')useComputerStore.getState().standby();else requestRestart();}} onCancel={()=>setShutdownOptions(false)}/>}
     {taskbarMenu&&!desktopBlocked&&<div className="context-menu taskbar-context-menu" style={{left:taskbarMenu.x,top:taskbarMenu.y}} onClick={event=>event.stopPropagation()}>{taskbarMenu.windowId?(()=>{const target=windows.find(item=>item.id===taskbarMenu.windowId);if(!target)return null;return <><button disabled={target.mode==='normal'} onClick={()=>{if(target.mode==='maximized')useWindowStore.getState().toggleMaximize(target.id,stageBounds);else useWindowStore.getState().restore(target.id);useWindowStore.getState().focus(target.id);setTaskbarMenu(null);}}>还原(R)</button><button disabled={target.mode==='minimized'} onClick={()=>{useWindowStore.getState().minimize(target.id);setTaskbarMenu(null);}}>最小化(N)</button><button disabled={target.mode==='maximized'||['sound-recorder','minesweeper','oo-login','broadband','connection-properties','system-properties','date-time','display-properties'].includes(target.appId)} onClick={()=>{useWindowStore.getState().restore(target.id);useWindowStore.getState().toggleMaximize(target.id,stageBounds);useWindowStore.getState().focus(target.id);setTaskbarMenu(null);}}>最大化(X)</button><hr/><button className="context-default" onClick={()=>{setTaskbarMenu(null);requestClose(target);}}>关闭(C)</button></>;})():<><button onClick={()=>{setTaskbarMenu(null);openApp('task-manager');}}>任务管理器(K)</button><button onClick={()=>{setTaskbarMenu(null);showDesktop();}}>显示桌面(S)</button><hr/><button onClick={()=>{setTaskbarMenu(null);openApp('date-time');}}>调整日期/时间(A)</button></>}</div>}
     {runOpen&&<RunDialog error={runError} onRun={runCommand} onCancel={()=>{setRunOpen(false);setRunError(undefined);}}/>}
     {logoffOptions&&<ModalDialog title="注销 Windows" text="确定要注销吗？" icon="dialog-question" actions={[{label:'注销(L)',run:requestLogoff},{label:'取消',run:()=>setLogoffOptions(false)}]} onClose={()=>setLogoffOptions(false)}/>}
     {computer.phase!=='desktop'&&shutdownView==='none'&&<XpStartup phase={computer.phase} avatarUrl={userImage} userName="陈默" onLogin={()=>useComputerStore.getState().loginUser()} onPower={()=>setShutdownOptions(true)} onWake={()=>useComputerStore.getState().wake()}/>}
     {pauseMenu&&<div className="modal-shade" onClick={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setPauseMenu(false);clock?.resume();}}}>
       <div className="xp-dialog pause-dialog evening-pause" role="dialog" aria-label="游戏菜单" aria-modal="true"><header>游戏菜单 · 已暂停</header><div className="dialog-body">
         <div className="pause-settings"><label><input type="checkbox" checked={audioSubtitles} onChange={event=>setAudioSubtitles(event.target.checked)}/>音频字幕</label><label>主音量<input aria-label="主音量" type="range" min="0" max="1" step="0.01" value={masterVolume} onChange={event=>setMasterVolume(Number(event.target.value))}/></label>
         <label><input type="checkbox" checked={gentleVideo} onChange={event=>setGentleVideo(event.target.checked)}/>降低惊吓强度（放慢近景动作，关闭碰撞声）</label></div>
         <details className="music-credits"><summary>音乐与素材来源</summary>{musicCredits.map(credit=><p key={credit.title}><a href={credit.sourceUrl} target="_blank" rel="noreferrer">{credit.title}</a> · {credit.artist}<br/><a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a> · {credit.changes}</p>)}</details>
         <div className="dialog-actions"><button className="xp-button" autoFocus onClick={()=>{setPauseMenu(false);clock?.resume();}}>继续游戏</button><button className="xp-button" onClick={()=>void returnToTitle()}>返回标题</button></div>
       </div></div>
     </div>}
    {dialog?.kind==='close'&&<ModalDialog icon="dialog-warning" title={titleByApp[closeTargetWindow?.appId??'notepad']??'记事本'} text={'“'+closeTargetName+'”的'+(closeTargetWindow?.appId==='sound-recorder'?'内容':'文字')+'已经改变。\n\n想保存文件吗？'} actions={[{label:'是(Y)',run:()=>void resolveClose('save')},{label:'否(N)',run:()=>void resolveClose('discard')},{label:'取消',run:()=>void resolveClose('cancel')}]} onClose={()=>void resolveClose('cancel')}/>}
    {dialog?.kind==='delete'&&<ModalDialog icon="dialog-question" title="确认文件删除" text={'确实要把“'+dialog.file.name+'”放入回收站吗？'} actions={[{label:'是(Y)',run:()=>void resolveDelete(true)},{label:'否(N)',run:()=>void resolveDelete(false)}]} onClose={()=>void resolveDelete(false)}/>}
    {dialog?.kind==='clearTrash'&&<ModalDialog icon="dialog-warning" title="确认删除多个文件" text="确实要永久删除这些项目吗？" actions={[{label:'是(Y)',run:()=>void resolveDelete(true)},{label:'否(N)',run:()=>void resolveDelete(false)}]} onClose={()=>void resolveDelete(false)}/>}
    {dialog?.kind==='openAudio'&&<VirtualFileDialog items={vfsFiles} initialDirectory={dialog.directory} onOpen={file=>{setDialog(null);openApp('sound-recorder',file);}} onCancel={()=>setDialog(null)}/>}
    {dialog?.kind==='openText'&&<VirtualFileDialog mode="text" items={vfsFiles} initialDirectory={dialog.directory} onOpen={file=>{setDialog(null);openApp('notepad',file);}} onCancel={()=>setDialog(null)}/>}
     {(dialog?.kind==='sendImage'||dialog?.kind==='sendFile')&&<VirtualFileDialog mode={dialog.kind==='sendImage'?'image':'transfer'} items={vfsFiles} initialDirectory={dialog.directory} onOpen={file=>{setDialog(null);void sendQqFile(file.id);}} onCancel={()=>setDialog(null)}/>}
    {dialog?.kind==='properties'&&<PropertiesDialog file={dialog.file} onClose={()=>setDialog(null)}/>}
    {(dialog?.kind==='saveAs'||dialog?.kind==='saveAsAudio')&&<VirtualSaveDialog key={dialog.windowId} items={vfsFiles} initialDirectory={saveAsDirectory} value={saveAsName} onChange={setSaveAsName} onDirectoryChange={setSaveAsDirectory} onConfirm={()=>void confirmSaveAs()} onCancel={cancelSaveAs} kind={dialog.kind==='saveAsAudio'?'audio':'text'}/>}
    {overwriteTarget&&<ModalDialog icon="dialog-warning" title="确认另存为" text={'“'+overwriteTarget.name+'”已存在。\n要替换它吗？'} actions={[{label:'是(Y)',run:()=>void confirmSaveAs(overwriteTarget.id)},{label:'否(N)',run:()=>setOverwriteTarget(null)}]} onClose={()=>setOverwriteTarget(null)}/>}
    {shutdownQueue.length>0&&!dialog&&<ModalDialog icon="dialog-warning" title={titleByApp[shutdownTargetWindow?.appId??'notepad']??'记事本'} text={'“'+shutdownTargetName+'”的'+(shutdownTargetWindow?.appId==='sound-recorder'?'内容':'文字')+'已经改变。\n\n想保存文件吗？'} actions={[{label:'是(Y)',run:()=>void answerShutdown('save')},{label:'否(N)',run:()=>void answerShutdown('discard')},{label:'取消',run:()=>void answerShutdown('cancel')}]} onClose={()=>void answerShutdown('cancel')}/>}
    {vfsNotice&&<ModalDialog title="Microsoft Windows" text={vfsNotice} icon="dialog-warning" actions={[{label:'确定',run:()=>setVfsNotice(null)}]} onClose={()=>setVfsNotice(null)}/>}
    {!vfsReady&&<div className="vfs-loading">{vfsError?'无法启动虚拟文件系统：'+vfsError:'正在加载桌面…'}</div>}
    {screenSaver&&<div className="screensaver" ref={el=>{if(el && document.activeElement !== el)el.focus({preventScroll:true});}} onContextMenu={event=>event.preventDefault()} onWheel={event=>{event.stopPropagation();dismissScreensaver();}} onPointerDown={event=>{event.preventDefault();event.stopPropagation();dismissScreensaver();}} onPointerMove={event=>{event.stopPropagation();dismissScreensaver();}} onKeyDown={event=>{event.preventDefault();event.stopPropagation();dismissScreensaver();}} tabIndex={0}><img src={screensaverStage===1?CHAIR_STAGE_1_URL:CHAIR_STAGE_2_URL} alt=""/></div>}
    {shutdownView!=='none'&&<div className={'shutdown-scene '+shutdownView}>{(shutdownView==='saving'||shutdownView==='closing')?<div className="xp-shutdown-screen"><header className="xp-shutdown-bar"/><div className="xp-shutdown-mid"><div className="xp-shutdown-content"><img src={new URL('assets/themes/xp/startup-original/logon-brand.png',document.baseURI).href} width={137} height={86} alt="Microsoft Windows XP"/><span>{shutdownView==='saving'?'正在保存设置…':'Windows 正在关机…'}</span></div></div><footer className="xp-shutdown-bar"/></div>:shutdownView==='title'?zhDesktop.gameTitle:''}{shutdownView==='breath'&&audioSubtitles&&<span className="audio-caption" role="status">[黑暗中传来一声生涩的呼吸]</span>}</div>}
    {shutdownView==='title'&&chapterArchived&&onContinueStory&&<button className="series-next-night" onClick={onContinueStory}>6 月 9 日　·　考完以后　→</button>}
  </section></div></main>;
}
