import type { FolderEntry } from '../Folder';

export type SortKey = 'name' | 'date' | 'type' | 'size';
export type Display = 'list' | 'details' | 'tiles' | 'icons';
export const columns: Record<SortKey, string> = {name:'名称', date:'修改日期', type:'类型', size:'大小'};
export const views: Record<Display, string> = {icons:'大图标', tiles:'平铺', list:'列表', details:'详细信息'};
export const isFolder = (file: FolderEntry) => file.directory || file.icon === 'folder';
export const isLocation = (file: FolderEntry) => isFolder(file) || file.icon === 'drive' || file.icon === 'computer';
export const isReadOnly = (file: FolderEntry) => !!(file.readOnly || file.readonly);
export const pathText = (value: string) => value.replaceAll('/', '\\');
export const modified = (file: FolderEntry) => file.modified ?? file.date ?? '';

export function typeOf(file: FolderEntry) {
  if (file.type) return file.type;
  if (isFolder(file)) return '文件夹';
  if (file.icon === 'drive') return '磁盘';
  const ext = file.name.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
  const names: Record<string,string> = {
    txt:'文本文档', jpg:'JPEG 图像', jpeg:'JPEG 图像', png:'PNG 图像', bmp:'位图图像',
    doc:'Word 文档', docx:'Word 文档', xls:'Excel 工作表', xlsx:'Excel 工作表', wav:'波形声音', mp3:'MP3 音频',
  };
  return ext ? names[ext] || `${ext.toUpperCase()} 文件` : file.description || '文件';
}

export function filePaths(file: FolderEntry, fallback: string) {
  const path = pathText(file.path || fallback).replace(/\\+$/, '');
  const suffix = `\\${file.name}`;
  const full = path.toLowerCase().endsWith(suffix.toLowerCase());
  return {
    folder: full ? path.slice(0, -suffix.length) : path,
    full: full ? path : path ? path + suffix : file.name,
  };
}

/** A chapter can supply an exact count or just the Explorer display string.
 * Treat rounded values as estimates for sorting, never as exact metadata. */
export function bytesOf(file: FolderEntry) {
  if (file.bytes != null) return file.bytes;
  const parsed = file.size?.replaceAll(',', '').trim().match(/^(\d+(?:\.\d+)?)\s*([KMGT]?)(?:i?B|字节)?$/i);
  if (!parsed) return -1;
  return Math.round(Number(parsed[1]) * 1024 ** (' KMGT'.indexOf(parsed[2].toUpperCase())));
}

export function byteLabel(value: number) {
  if (value < 0) return '';
  if (value < 1024) return `${value} 字节`;
  const power = Math.min(4, Math.floor(Math.log(value) / Math.log(1024)));
  return `${Number((value / 1024 ** power).toFixed(2))} ${['B','KB','MB','GB','TB'][power]}`;
}
export const sizeOf = (file: FolderEntry) => file.size ?? byteLabel(file.bytes ?? -1);

const order = new Intl.Collator('zh-CN', {numeric:true, sensitivity:'base'});
export function compare(a: FolderEntry, b: FolderEntry, key: SortKey, ascending: boolean) {
  const directories = Number(!!isFolder(b)) - Number(!!isFolder(a));
  if (directories) return directories;
  const result = key === 'size' ? bytesOf(a) - bytesOf(b) :
    key === 'type' ? order.compare(typeOf(a), typeOf(b)) :
    key === 'date' ? order.compare(modified(a), modified(b)) : order.compare(a.name, b.name);
  return (result || order.compare(a.name, b.name)) * (ascending ? 1 : -1);
}
