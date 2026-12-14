import { cast } from './cast';

export const zhDesktop: Record<string, string> = {
  gameTitle: 'windows.old',
  chapterTitle: '第一章 · 空椅与录音机',
  start: '开始',
  startGame: '开始游戏',
  continueGame: '继续游戏',
  newGame: '开始新游戏',
  computer: '我的电脑',
  documents: '我的文档',
  recycle: '回收站',
  exam: '高考复习',
  photos: '毕业照片',
  recordings: '英语录音',
  music: '本地音乐',
  minesweeper: '扫雷',
  oo: 'QQ',
  explorer: '资源管理器',
  notepad: '记事本',
  imageViewer: '图片和传真查看器',
  recorder: '录音机',
  mediaPlayer: 'Windows Media Player',
  localChat: `与 ${cast.akai} 聊天中`,
};

const virtualFolderNamesZh: Record<string, string> = {
  '桌面': '桌面',
  '我的文档': '我的文档',
  '我的图片': '我的图片',
  '高考复习': '高考复习',
  '毕业照片': '毕业照片',
  '英语录音': '英语录音',
  '本地音乐': '本地音乐',
  'Escritorio': '桌面',
  'Mis documentos': '我的文档',
  'Mis imágenes': '我的图片',
  'Repaso del examen': '高考复习',
  'Fotos de graduación': '毕业照片',
  'Grabaciones de inglés': '英语录音',
  'Música local': '本地音乐',
};

export function formatVirtualPath(path: string): string {
  return path.split('/').map((part) => virtualFolderNamesZh[part] ?? part).join(' › ');
}
