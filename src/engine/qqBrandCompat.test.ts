import { describe, expect, it } from 'vitest';
import type { GameFile } from '../apps/contracts';
import { createCh1VfsSeed } from '../chapters/ch01/vfsSeed';
import { migrateLegacyQqSessionSnapshot, migrateLegacyQqVfsDefaults } from './qqBrandCompat';
import type { SessionSnapshot } from './sessionSaveService';
import { createVfs, type PersistedVfsState, type SeedNode, type VfsPersistence } from './vfs';
import type { WindowState } from './windowStore';

const legacyAccountText = '家里的上网账号\n\n宽带：cm2008@adsl\n密码：12345678\n\nOO号码：85306172\nOO密码：xiaomo08\n\n密码改了记得把这里也改掉。';
const currentAccountText = '家里的上网账号\n\n宽带：cm2008@adsl\n密码：12345678\n\nQQ号码：85306172\nQQ密码：xiaomo08\n\n密码改了记得把这里也改掉。';
const historicalChatText = [
  '阿凯  21:36：考完去网吧不？这回我请客。',
  '陈默  21:38：不知道，感觉这次又要考砸了……',
  '阿凯  21:38：你想那么多干嘛啊',
  '阿凯  21:39：考完再说呗，我又不嫌你丢人。',
  '陈默  21:40：嗯。',
].join('\n\n');
const defaultIds = ['oo-shortcut', 'chat-log', 'account-notes'] as const;

class MemoryPersistence implements VfsPersistence {
  private state: PersistedVfsState = { schemaVersion: 1, nodes: {}, tombstones: {} };
  beforeNextTransaction: (() => Promise<void>) | undefined;

  async read(): Promise<PersistedVfsState> {
    return { schemaVersion: 1, nodes: { ...this.state.nodes }, tombstones: { ...this.state.tombstones } };
  }

  async transact<Result>(mutate: (state: PersistedVfsState) => { state: PersistedVfsState; result: Result }): Promise<Result> {
    const before = this.beforeNextTransaction;
    this.beforeNextTransaction = undefined;
    await before?.();
    const outcome = mutate(await this.read());
    this.state = outcome.state;
    return outcome.result;
  }

  close(): void {}
}

function legacySeed(): SeedNode[] {
  return createCh1VfsSeed().map(node => {
    if (node.id === 'oo-shortcut') return { ...node, name: 'OO' };
    if (node.id === 'chat-log') return { ...node, name: 'OO本地聊天记录.txt', content: historicalChatText };
    if (node.id === 'account-notes') return { ...node, content: legacyAccountText };
    return node;
  });
}

async function setup(seed: readonly SeedNode[] = legacySeed()) {
  const persistence = new MemoryPersistence();
  let nextId = 0;
  const vfs = await createVfs({ seed, persistence, storyNow: () => 900, idFactory: () => 'player-' + (++nextId) });
  return { vfs, persistence };
}

function textFile(id: string, path: string, content: string): GameFile {
  return { id, path, name: path.slice(path.lastIndexOf('/') + 1), kind: 'file', mime: 'text/plain', appId: 'notepad', content, createdAt: '2008-06-06T14:00:00.000Z', modifiedAt: '2008-06-06T14:00:00.000Z', size: new Blob([content]).size, readOnly: false, deleted: false };
}

function accountFile(): GameFile {
  return textFile('account-notes', '我的文档/上网账号.txt', currentAccountText);
}

function chatFile(): GameFile {
  return textFile('chat-log', '我的文档/QQ本地聊天记录.txt', historicalChatText);
}

function documentWindow(documentId = 'account-notes'): WindowState {
  return { id: 'window-' + documentId, appId: 'notepad', documentId, title: documentId === 'chat-log' ? 'OO本地聊天记录.txt - 记事本' : '上网账号.txt - 记事本', bounds: { x: 100, y: 80, width: 500, height: 380 }, mode: 'minimized', minimizedFrom: 'maximized', zIndex: 3, dirty: false };
}

function snapshot(overrides: Partial<SessionSnapshot> = {}): SessionSnapshot {
  return {
    schemaVersion: 1, storyTimeMs: 100, gameTimeMs: 50, chairStage: 1, chairStage1Observed: false,
    observedAnomalyIds: ['diary.reply'], diaryReplyPhase: 'completed', screensaverUsed: false,
    finalLinePhase: 'waiting', shutdownPhase: 'idle', networkConnected: false, nextEventSeq: 4, events: [],
    windows: [documentWindow()], focusedId: null, buffers: { 'account-notes': legacyAccountText, diary: '玩家日记' },
    dirtyDocuments: {}, explorerPaths: { 'window-explorer': '我的文档' }, imageStages: { 'chair-photo': 1 }, savedAt: 123,
    ...overrides,
  };
}

describe('legacy QQ VFS defaults', () => {
  it('upgrades a mounted old seed without changing IDs, metadata or unrelated files, and is idempotent', async () => {
    const { vfs, persistence } = await setup();
    const originals = await Promise.all(defaultIds.map(id => vfs.getNode(id)));
    const diary = await vfs.readFile('diary');

    expect(await migrateLegacyQqVfsDefaults(vfs)).toEqual(defaultIds);
    expect((await vfs.getNode('oo-shortcut')).name).toBe('QQ');
    expect((await vfs.getNode('chat-log')).name).toBe('QQ本地聊天记录.txt');
    await expect((await vfs.readFile('account-notes')).content.text()).resolves.toBe(currentAccountText);
    await expect((await vfs.readFile('chat-log')).content.text()).resolves.toBe(historicalChatText.replaceAll('阿凯','大勇'));
    for (const original of originals) {
      expect(await vfs.getNode(original.id)).toMatchObject({ id: original.id, parentId: original.parentId, createdAt: original.createdAt, modifiedAt: original.modifiedAt, revision: original.revision, defaultAppId: original.defaultAppId });
    }
    expect((await vfs.readFile('diary')).node).toEqual(diary.node);
    await expect((await vfs.readFile('diary')).content.text()).resolves.toBe(await diary.content.text());
    const after = await persistence.read();
    expect(Object.keys(after.nodes).sort()).toEqual([...defaultIds].sort());
    expect(await migrateLegacyQqVfsDefaults(vfs)).toEqual([]);
    expect(await persistence.read()).toEqual(after);
    expect(createCh1VfsSeed().find(node => node.id === 'account-notes')?.content).toBe(currentAccountText);
  });

  it('migrates exact legacy overlays after reopening against the new chapter seed', async () => {
    const { vfs, persistence } = await setup();
    for (const id of defaultIds) await vfs.writeFile(id, await (await vfs.readFile(id)).content.text());
    const before = await persistence.read();
    await vfs.close();
    const reopened = await createVfs({ seed: createCh1VfsSeed(), persistence, storyNow: () => 5000 });

    expect(await migrateLegacyQqVfsDefaults(reopened)).toEqual(defaultIds);
    await expect((await reopened.readFile('account-notes')).content.text()).resolves.toBe(currentAccountText);
    expect(await reopened.getPath('chat-log')).toBe('C:\\我的文档\\QQ本地聊天记录.txt');
    const after = await persistence.read();
    for (const id of defaultIds) {
      expect(after.nodes[id]).toMatchObject({ revision: before.nodes[id].revision, modifiedAt: before.nodes[id].modifiedAt, createdAt: before.nodes[id].createdAt, parentId: before.nodes[id].parentId });
    }
    expect(await migrateLegacyQqVfsDefaults(reopened)).toEqual([]);
  });

  for (const id of defaultIds) {
    it.each(['rename', 'move', 'edit', 'trash', 'delete'] as const)('preserves a player %s of ' + id, async operation => {
      const { vfs, persistence } = await setup();
      if (operation === 'rename') await vfs.rename(id, '玩家-' + (await vfs.getNode(id)).name);
      if (operation === 'move') { await vfs.cut(id); await vfs.paste(vfs.rootId); }
      if (operation === 'edit') await vfs.writeFile(id, '玩家内容 OO QQ');
      if (operation === 'trash' || operation === 'delete') await vfs.deleteToTrash(id);
      if (operation === 'delete') await vfs.deletePermanently(id);
      const before = await persistence.read();

      expect(await migrateLegacyQqVfsDefaults(vfs)).not.toContain(id);
      const after = await persistence.read();
      expect(after.nodes[id]).toEqual(before.nodes[id]);
      expect(after.tombstones).toEqual(before.tombstones);
      if (operation === 'delete' || operation === 'trash') {
        await expect(vfs.getNode(id)).rejects.toMatchObject({ code: 'not-found' });
      } else {
        await expect((await vfs.readFile(id)).content.text()).resolves.toBe(await before.nodes[id].content?.text());
      }
    });
  }

  it.each(['trash', 'delete'] as const)('preserves all descendants when their parent directory is sent to %s', async operation => {
    const { vfs, persistence } = await setup();
    await vfs.deleteToTrash('my-documents');
    if (operation === 'delete') await vfs.deletePermanently('my-documents');
    const before = await persistence.read();
    expect(await migrateLegacyQqVfsDefaults(vfs)).toEqual(['oo-shortcut']);
    const after = await persistence.read();
    expect(after.tombstones).toEqual(before.tombstones);
    for (const id of ['my-documents', 'chat-log', 'account-notes']) expect(after.nodes[id]).toEqual(before.nodes[id]);
  });

  it.each([
    { protected: true },
    { mimeType: 'application/octet-stream' },
    { defaultAppId: 'wordpad' },
  ])('leaves protected or reassociated account nodes untouched: %j', async patch => {
    const seed = legacySeed().map(node => node.id === 'account-notes' ? { ...node, ...patch } : node);
    const { vfs, persistence } = await setup(seed);
    expect(await migrateLegacyQqVfsDefaults(vfs)).not.toContain('account-notes');
    expect((await persistence.read()).nodes['account-notes']).toBeUndefined();
    await expect((await vfs.readFile('account-notes')).content.text()).resolves.toBe(legacyAccountText);
  });

  it('skips a rename when the target name belongs to another player node', async () => {
    const { vfs, persistence } = await setup();
    const collision = await vfs.createFile('desktop', 'qq', 'player-owned shortcut name');
    const before = await persistence.read();
    expect(await migrateLegacyQqVfsDefaults(vfs)).toEqual(['chat-log', 'account-notes']);
    expect((await vfs.getNode('oo-shortcut')).name).toBe('OO');
    expect((await persistence.read()).nodes[collision.id]).toEqual(before.nodes[collision.id]);
    expect((await vfs.listDirectory('desktop')).filter(node => node.name.toLowerCase() === 'qq')).toHaveLength(1);
  });

  it('preserves a concurrent player write after the old Blob was compared', async () => {
    const { vfs, persistence } = await setup();
    const edited = legacyAccountText.replace('85306172', '95306172');
    persistence.beforeNextTransaction = async () => { await vfs.writeFile('account-notes', edited); };
    expect(await migrateLegacyQqVfsDefaults(vfs)).toEqual(['oo-shortcut', 'chat-log']);
    await expect((await vfs.readFile('account-notes')).content.text()).resolves.toBe(edited);
    expect((await vfs.getNode('account-notes')).revision).toBe(2);
  });

  it('upgrades and refreshes an already mounted store while using the resumed story clock', async () => {
    const { useVfsStore } = await import('./vfsStore');
    const previous = useVfsStore.getState();
    const { vfs } = await setup();
    useVfsStore.setState({ service: vfs, ready: true, files: [] });
    try {
      await useVfsStore.getState().initialize(() => 12345);
      expect(useVfsStore.getState().service).toBe(vfs);
      expect(useVfsStore.getState().files.find(file => file.id === 'oo-shortcut')?.path).toBe('桌面/QQ');
      expect(useVfsStore.getState().files.find(file => file.id === 'account-notes')?.content).toBe(currentAccountText);
      const original = await vfs.getNode('account-notes');
      const written = await vfs.writeFile('account-notes', currentAccountText + '\n玩家');
      expect(written.createdAt).toBe(original.createdAt);
      expect(written.modifiedAt).toBe(12345);
      await useVfsStore.getState().initialize(() => 67890);
      await expect((await vfs.readFile('account-notes')).content.text()).resolves.toBe(currentAccountText + '\n玩家');
    } finally {
      useVfsStore.setState(previous);
      await vfs.close();
    }
  });
});

describe('legacy QQ snapshot compatibility', () => {
  it('updates the untouched transcript buffer while keeping a custom draft unchanged', () => {
    const file = { ...chatFile(), content: historicalChatText.replaceAll('阿凯','大勇') };
    const old = snapshot({buffers:{'chat-log':historicalChatText}});
    expect(migrateLegacyQqSessionSnapshot(old,[file]).buffers['chat-log']).toEqual(file.content);
    const dirty = {...old,dirtyDocuments:{'chat-log':true}};
    expect(migrateLegacyQqSessionSnapshot(dirty,[file])).toBe(dirty);
    const edited = snapshot({buffers:{'chat-log':'阿凯是玩家自己写下的字'}});
    expect(migrateLegacyQqSessionSnapshot(edited,[file])).toBe(edited);
  });
  it.each([{}, { 'account-notes': false }] as Record<string, boolean>[])('upgrades a clean exact account buffer with dirty map %j', dirtyDocuments => {
    const original = snapshot({ dirtyDocuments });
    const migrated = migrateLegacyQqSessionSnapshot(original, [accountFile()]);
    expect(migrated).not.toBe(original);
    expect(migrated.buffers).toEqual({ ...original.buffers, 'account-notes': currentAccountText });
    expect(migrated).toEqual({ ...original, buffers: migrated.buffers });
    expect(original.buffers['account-notes']).toBe(legacyAccountText);
    expect(migrateLegacyQqSessionSnapshot(migrated, [accountFile()])).toBe(migrated);
  });

  it.each(['dirty-map', 'dirty-window', 'edited-buffer'] as const)('preserves player buffers marked by %s', reason => {
    const original = snapshot({
      ...(reason === 'dirty-map' ? { dirtyDocuments: { 'account-notes': true } } : {}),
      ...(reason === 'dirty-window' ? { windows: [{ ...documentWindow(), dirty: true }] } : {}),
      ...(reason === 'edited-buffer' ? { buffers: { 'account-notes': legacyAccountText + '\n玩家自己的密码' } } : {}),
    });
    expect(migrateLegacyQqSessionSnapshot(original, [accountFile()])).toBe(original);
  });

  it.each([
    { deleted: true },
    { name: '玩家账号.txt', path: '我的文档/玩家账号.txt' },
    { path: '桌面/上网账号.txt' },
    { content: currentAccountText + '\n玩家编辑' },
    { mime: 'application/octet-stream' },
    { appId: 'wordpad' },
  ])('preserves the old buffer when the actual account file has changed: %j', patch => {
    const original = snapshot();
    expect(migrateLegacyQqSessionSnapshot(original, [{ ...accountFile(), ...patch }])).toBe(original);
  });

  it('keeps missing VFS files missing instead of rebuilding saved account buffers', () => {
    const original = snapshot();
    expect(migrateLegacyQqSessionSnapshot(original, [])).toBe(original);
  });

  it('updates only the exact legacy chat title and preserves all window and story state', () => {
    const chatWindow = documentWindow('chat-log');
    const customWindow = { ...chatWindow, id: 'custom-title', title: '玩家的聊天记录' };
    const dirtyWindow = { ...chatWindow, id: 'dirty-chat', dirty: true };
    const original = snapshot({ windows: [chatWindow, customWindow, dirtyWindow], buffers: { 'chat-log': '未保存的聊天编辑' }, dirtyDocuments: { 'chat-log': true } });
    const migrated = migrateLegacyQqSessionSnapshot(original, [chatFile()]);
    expect(migrated.windows[0]).toEqual({ ...chatWindow, title: 'QQ本地聊天记录.txt - 记事本' });
    expect(migrated.windows[1]).toBe(customWindow);
    expect(migrated.windows[2]).toEqual({ ...dirtyWindow, title: 'QQ本地聊天记录.txt - 记事本' });
    expect(migrated.buffers).toBe(original.buffers);
    expect(migrated.dirtyDocuments).toBe(original.dirtyDocuments);
    expect(migrated).toEqual({ ...original, windows: migrated.windows });
    expect(migrateLegacyQqSessionSnapshot(migrated, [chatFile()])).toBe(migrated);
  });

  it.each([
    { deleted: true },
    { name: '玩家聊天.txt', path: '我的文档/玩家聊天.txt' },
    { path: '桌面/QQ本地聊天记录.txt' },
    { content: historicalChatText + '\n玩家编辑' },
  ])('preserves chat titles when the actual file has changed: %j', patch => {
    const original = snapshot({ windows: [documentWindow('chat-log')], buffers: {} });
    expect(migrateLegacyQqSessionSnapshot(original, [{ ...chatFile(), ...patch }])).toBe(original);
  });
});
