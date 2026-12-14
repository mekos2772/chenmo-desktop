import type { GameFile } from '../apps/contracts';
import type { SessionSnapshot } from './sessionSaveService';
import type { VfsFileDefaultMigration, VirtualFileSystem } from './vfs';
import { cast } from '../locales/cast';

// Historical shipped values are literal on purpose: never search/replace player text.
const legacyAccountText = '家里的上网账号\n\n宽带：cm2008@adsl\n密码：12345678\n\nOO号码：85306172\nOO密码：xiaomo08\n\n密码改了记得把这里也改掉。';
const currentAccountText = '家里的上网账号\n\n宽带：cm2008@adsl\n密码：12345678\n\nQQ号码：85306172\nQQ密码：xiaomo08\n\n密码改了记得把这里也改掉。';
const historicalChatText = [
  '阿凯  21:36：考完去网吧不？这回我请客。',
  '陈默  21:38：不知道，感觉这次又要考砸了……',
  '阿凯  21:38：你想那么多干嘛啊',
  '阿凯  21:39：考完再说呗，我又不嫌你丢人。',
  '陈默  21:40：嗯。',
].join('\n\n');
const currentChatText = historicalChatText.replaceAll('阿凯', cast.akai);

const defaultMigrations: readonly VfsFileDefaultMigration[] = [
  { id: 'oo-shortcut', from: { parentId: 'desktop', name: 'OO', text: '', mimeType: 'application/x-virtual-shortcut', defaultAppId: 'oo' }, to: { name: 'QQ' } },
  { id: 'chat-log', from: { parentId: 'my-documents', name: 'OO本地聊天记录.txt', text: historicalChatText, mimeType: 'text/plain', defaultAppId: 'notepad' }, to: { name: 'QQ本地聊天记录.txt', text:currentChatText } },
  { id: 'chat-log', from: { parentId: 'my-documents', name: 'QQ本地聊天记录.txt', text: historicalChatText, mimeType: 'text/plain', defaultAppId: 'notepad' }, to: { text:currentChatText } },
  { id: 'account-notes', from: { parentId: 'my-documents', name: '上网账号.txt', text: legacyAccountText, mimeType: 'text/plain', defaultAppId: 'notepad' }, to: { text: currentAccountText } },
];

/** Upgrade only the three known legacy defaults; IDs and player metadata stay intact. */
export function migrateLegacyQqVfsDefaults(vfs: VirtualFileSystem): Promise<string[]> {
  return vfs.migrateFileDefaults(defaultMigrations);
}

/**
 * Call after VFS initialization and before hydrating React/window buffers.
 * A dirty buffer is player data even if it currently matches the old default.
 * Missing/renamed/moved/edited files are deliberately not reconstructed here.
 */
export function migrateLegacyQqSessionSnapshot(snapshot: SessionSnapshot, files: readonly GameFile[]): SessionSnapshot {
  const account = files.find(file => file.id === 'account-notes' && !file.deleted && file.kind === 'file' &&
    file.path === '我的文档/上网账号.txt' && file.name === '上网账号.txt' && file.mime === 'text/plain' &&
    file.appId === 'notepad' && file.content === currentAccountText);
  const dirtyAccountWindow = snapshot.windows.some(window => window.documentId === 'account-notes' && window.dirty);
  const replaceAccountBuffer = !!account && snapshot.buffers['account-notes'] === legacyAccountText &&
    snapshot.dirtyDocuments['account-notes'] !== true && !dirtyAccountWindow;
  const history = files.find(file => file.id === 'chat-log' && !file.deleted && file.kind === 'file' &&
    file.path === '我的文档/QQ本地聊天记录.txt' && file.name === 'QQ本地聊天记录.txt' &&
    (file.content === historicalChatText || file.content === currentChatText));
  const replaceHistoryBuffer = history?.content === currentChatText && snapshot.buffers['chat-log'] === historicalChatText &&
    !snapshot.dirtyDocuments['chat-log'] && !snapshot.windows.some(window => window.documentId === 'chat-log' && window.dirty);
  let windows = snapshot.windows;
  if (history) {
    windows = snapshot.windows.map(window => window.appId === 'notepad' && window.documentId === 'chat-log' &&
      window.title === 'OO本地聊天记录.txt - 记事本' ? { ...window, title: 'QQ本地聊天记录.txt - 记事本' } : window);
    if (windows.every((window, index) => window === snapshot.windows[index])) windows = snapshot.windows;
  }
  if (!replaceAccountBuffer && !replaceHistoryBuffer && windows === snapshot.windows) return snapshot;
  return {
    ...snapshot,
    ...((replaceAccountBuffer || replaceHistoryBuffer) ? { buffers: { ...snapshot.buffers,
      ...(replaceAccountBuffer ? {'account-notes': currentAccountText} : {}), ...(replaceHistoryBuffer ? {'chat-log':currentChatText} : {}),
    } } : {}),
    windows,
  };
}
