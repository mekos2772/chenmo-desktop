import { create } from 'zustand';
import { createVfs, type VirtualFileSystem, type VfsEntry, type VfsContent, type VfsVolumeInfo, type CreateFileOptions } from './vfs';
import type { GameFile } from '../apps/contracts';
import { CH1_ASSET_BY_FILE_ID, CH1_VFS_DATABASE, loadCh1VfsSeed } from '../chapters/ch01/vfsSeed';
import { migrateLegacyQqVfsDefaults } from './qqBrandCompat';

interface VfsStoreState {
 service: VirtualFileSystem | null;
 files: GameFile[];
 trash: GameFile[];
  volumeInfo: VfsVolumeInfo | null;
 ready: boolean;
 clipboardMode: 'copy'|'cut'|null;
 error: string | null;
 initialize: (storyNow: () => number) => Promise<void>;
 refresh: () => Promise<void>;
 save: (id: string, content: VfsContent) => Promise<void>;
 createText: (parentId: string, name: string) => Promise<GameFile>;
 createFile: (parentId:string,name:string,content:VfsContent,options?:CreateFileOptions)=>Promise<GameFile>;
 readFileContent:(id:string)=>Promise<Blob>;
 createDirectory: (parentId: string, name: string) => Promise<GameFile>;
 rename: (id: string, name: string) => Promise<void>;
 deleteToTrash: (id: string) => Promise<void>;
 restore: (id: string) => Promise<void>;
 permanentlyDelete: (id: string) => Promise<void>;
 clearTrash: () => Promise<void>;
 copy: (ids: string[]) => Promise<void>;
 cut: (ids: string[]) => Promise<void>;
 paste: (directoryId: string) => Promise<void>;
 restartFromSeed: () => Promise<void>;
  resetRuntime: () => void;
}

function relativePath(absolutePath: string, volumeId: string): string {
 const prefix = volumeId + '\\';
 const value = absolutePath.startsWith(prefix) ? absolutePath.slice(prefix.length) : '';
 return value.replaceAll('\\','/');
}
async function toGameFile(service:VirtualFileSystem,entry:VfsEntry):Promise<GameFile>{
 const path=relativePath(await service.getPath(entry.id),service.volumeId);
 let content:string|undefined;
 if(entry.kind==='file'&&entry.mimeType?.startsWith('text/')) content=await (await service.readFile(entry.id)).content.text();
 return {id:entry.id,revision:entry.revision,path,name:entry.name,kind:entry.mimeType==='application/x-virtual-shortcut'?'shortcut':entry.kind,mime:entry.mimeType,appId:entry.defaultAppId,content,assetId:CH1_ASSET_BY_FILE_ID.get(entry.id),createdAt:new Date(entry.createdAt).toISOString(),modifiedAt:new Date(entry.modifiedAt).toISOString(),size:entry.sizeBytes,readOnly:entry.isProtected,deleted:entry.trashed};
}
async function loadEntries(service:VirtualFileSystem):Promise<GameFile[]>{
 const result:GameFile[]=[];
 const walk=async(directoryId:string):Promise<void>=>{for(const entry of await service.listDirectory(directoryId)){result.push(await toGameFile(service,entry));if(entry.kind==='directory')await walk(entry.id);}};
 await walk(service.rootId);return result;
}
async function loadTrash(service:VirtualFileSystem):Promise<GameFile[]>{const entries=await service.listTrash();return Promise.all(entries.map(async(entry)=>{try{return await toGameFile(service,entry)}catch{return{id:entry.id,path:'回收站',name:entry.name,kind:entry.mimeType==='application/x-virtual-shortcut'?'shortcut':entry.kind,mime:entry.mimeType,createdAt:new Date(entry.createdAt).toISOString(),modifiedAt:new Date(entry.modifiedAt).toISOString(),size:entry.sizeBytes,readOnly:entry.isProtected,deleted:true}}}));}
async function refreshStore(service:VirtualFileSystem):Promise<void>{const [files,trash,volumeInfo]=await Promise.all([loadEntries(service),loadTrash(service),service.getVolumeInfo()]);useVfsStore.setState({files,trash,volumeInfo,ready:true,error:null});}
function report(error:unknown):string{return error instanceof Error?error.message:'虚拟文件操作失败。';}
let initializationPromise: Promise<void> | null = null;
let currentStoryNow: (() => number) | null = null;
export const useVfsStore=create<VfsStoreState>((set,get)=>({
 service:null,files:[],trash:[],volumeInfo:null,ready:false,error:null,clipboardMode:null,
  initialize:(storyNow)=>{
   currentStoryNow=storyNow;
   const existing=get().service;
   if(existing){existing.setStoryNow(storyNow);if(initializationPromise)return initializationPromise;initializationPromise=(async()=>{try{const changed=await migrateLegacyQqVfsDefaults(existing);if(changed.length)await refreshStore(existing);}catch(error){set({error:report(error)});throw error;}finally{initializationPromise=null;}})();return initializationPromise;}
   if(initializationPromise)return initializationPromise;
   initializationPromise=(async()=>{
    set({error:null});
    try{
     const service=await createVfs({databaseName:CH1_VFS_DATABASE,volumeId:'C:',seed:await loadCh1VfsSeed(),storyNow});
     // Another session may have initialized while seed assets were loading.
     service.setStoryNow(currentStoryNow??storyNow);
     await migrateLegacyQqVfsDefaults(service);
      set({service});
     await refreshStore(service);
    }catch(error){set({error:report(error),ready:false});}
    finally{initializationPromise=null;}
   })();
   return initializationPromise;
  },
 refresh:async()=>{const service=get().service;if(!service)return;try{await refreshStore(service)}catch(error){set({error:report(error)})}},
 save:async(id,content)=>{const service=get().service;if(!service)return;try{await service.writeFile(id,content);await refreshStore(service)}catch(error){set({error:report(error)});throw error}},
 createText:async(parentId,name)=>{const service=get().service;if(!service)throw new Error('虚拟文件系统尚未准备好');const entry=await service.createFile(parentId,name,'',{mimeType:'text/plain',defaultAppId:'notepad'});await refreshStore(service);return toGameFile(service,entry)},
  createFile:async(parentId,name,content,options={})=>{const service=get().service;if(!service)throw new Error('虚拟文件系统尚未准备好');const entry=await service.createFile(parentId,name,content,options);await refreshStore(service);return toGameFile(service,entry)},
  readFileContent:async(id)=>{const service=get().service;if(!service)throw new Error('虚拟文件系统尚未准备好');return (await service.readFile(id)).content},
  createDirectory:async(parentId,name)=>{const service=get().service;if(!service)throw new Error('虚拟文件系统尚未准备好');const entry=await service.createDirectory(parentId,name);await refreshStore(service);return toGameFile(service,entry)},
 rename:async(id,name)=>{const service=get().service;if(!service)return;try{await service.rename(id,name);await refreshStore(service)}catch(error){set({error:report(error)});throw error}},
 deleteToTrash:async(id)=>{const service=get().service;if(!service)return;try{await service.deleteToTrash(id);await refreshStore(service)}catch(error){set({error:report(error)});throw error}},
 restore:async(id)=>{const service=get().service;if(!service)return;try{await service.restore(id,{onConflict:'rename'});await refreshStore(service)}catch(error){set({error:report(error)});throw error}},
 permanentlyDelete:async(id)=>{const service=get().service;if(!service)return;try{await service.deletePermanently(id);await refreshStore(service)}catch(error){set({error:report(error)});throw error}},
 clearTrash:async()=>{const service=get().service;if(!service)return;try{await service.clearTrash();await refreshStore(service)}catch(error){set({error:report(error)});throw error}},
 copy:async(ids)=>{const service=get().service;if(service){await service.copy(ids);set({clipboardMode:'copy'});}},
 cut:async(ids)=>{const service=get().service;if(service){await service.cut(ids);set({clipboardMode:'cut'});}},
 paste:async(directoryId)=>{const service=get().service;if(!service)return;try{await service.paste(directoryId);if(get().clipboardMode==='cut')set({clipboardMode:null});await refreshStore(service)}catch(error){set({error:report(error)});throw error}},
  restartFromSeed:async()=>{const service=get().service;if(!service)return;await service.resetToSeed();set({clipboardMode:null});await refreshStore(service)},
  resetRuntime:()=>{const service=get().service;set({service:null,files:[],trash:[],volumeInfo:null,ready:false,error:null,clipboardMode:null});initializationPromise=null;currentStoryNow=null;if(service)void service.close()},
}));
