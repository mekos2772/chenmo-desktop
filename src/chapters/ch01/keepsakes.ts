import type { ChapterSeedFile } from './definition';
import { cast } from '../../locales/cast';

/** Small, ordinary things Chen Mo kept from the last week before the exam. */
export const keepsakes: ChapterSeedFile[] = [
  {
    id: 'keepsake-netcafe-folder',
    path: '我的文档/我的图片/我画的',
    kind: 'directory',
    createdAt: '2008-04-13T15:36:00+08:00',
    modifiedAt: '2008-06-02T19:26:00+08:00',
  },
  {
    id: 'keepsake-netcafe-window',
    path: '我的文档/我的图片/我画的/老地方_靠窗.jpg',
    kind: 'file',
    mime: 'image/jpeg',
    appId: 'image-viewer',
    createdAt: '2008-06-02T19:26:00+08:00',
    modifiedAt: '2008-06-02T19:26:00+08:00',
    assetId: 'ch01.photo.netcafe',
    contentStatus: 'draft-from-expanded-script',
  },
  {
    id: 'keepsake-akai-sequence-note',
    path: `桌面/高考复习/数列_给${cast.akai}算的.txt`,
    kind: 'file',
    mime: 'text/plain',
    appId: 'notepad',
    createdAt: '2008-06-06T19:42:00+08:00',
    modifiedAt: '2008-06-06T19:42:00+08:00',
    content: [
      `${cast.akai}上次问的错位相减，重写一遍。最后一项容易看漏。`,
      '',
      'S = 1 + 2×2 + 3×2² + … + n×2ⁿ⁻¹',
      '2S = 2 + 2×2² + 3×2³ + … + n×2ⁿ',
      '',
      'S - 2S = 1 + 2 + 2² + … + 2ⁿ⁻¹ - n×2ⁿ',
      '      = (2ⁿ - 1) - n×2ⁿ',
      '所以 S = (n - 1)×2ⁿ + 1。',
      '',
      'n=1 代回去是 1，没错。给他抄的这份别再挤成一团。',
    ].join('\n'),
    contentStatus: 'draft-from-expanded-script',
  },
];
