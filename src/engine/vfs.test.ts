import { describe, expect, it } from 'vitest';
import {
  createVfs,
  VfsError,
  type PersistedVfsState,
  type VfsPersistence,
  type SeedNode,
} from './vfs';

class MemoryPersistence implements VfsPersistence {
  private state: PersistedVfsState = { schemaVersion: 1, nodes: {}, tombstones: {} };

  async read(): Promise<PersistedVfsState> {
    return {
      schemaVersion: this.state.schemaVersion,
      nodes: { ...this.state.nodes },
      tombstones: { ...this.state.tombstones },
    };
  }

  async transact<Result>(
    mutate: (current: PersistedVfsState) => { state: PersistedVfsState; result: Result },
  ): Promise<Result> {
    const current = await this.read();
    const outcome = mutate(current);
    this.state = outcome.state;
    return outcome.result;
  }

  close(): void {}
}

function setup(seed: readonly SeedNode[] = []) {
  let storyTime = 20_080_606_000;
  let nextId = 0;
  const persistence = new MemoryPersistence();
  const vfsPromise = createVfs({
    seed,
    persistence,
    storyNow: () => storyTime++,
    idFactory: () => 'player-' + (++nextId),
  });
  return { vfsPromise, persistence };
}

describe('virtual file system', () => {
  it('creates files and directories with stable IDs, story times and associations', async () => {
    const { vfsPromise } = setup();
    const vfs = await vfsPromise;
    const folder = await vfs.createDirectory(vfs.rootId, 'Notes');
    const file = await vfs.createFile(folder.id, 'draft.txt', 'hello');

    expect(folder.kind).toBe('directory');
    expect(file.source).toBe('player');
    expect(file.createdAt).toBeGreaterThan(folder.createdAt);
    expect(file.mimeType).toBe('text/plain');
    expect(file.defaultAppId).toBe('notepad');
    expect(file.sizeBytes).toBe(5);
    await expect((await vfs.readFile(file.id)).content.text()).resolves.toBe('hello');

    const renamed = await vfs.rename(file.id, 'final.txt', file.revision);
    expect(renamed.id).toBe(file.id);
    expect(renamed.revision).toBe(file.revision + 1);
    expect(renamed.modifiedAt).toBeGreaterThan(file.modifiedAt);
    expect(await vfs.getPath(renamed.id)).toBe('C:\\Notes\\final.txt');
    expect((await vfs.resolvePath('c:/notes/FINAL.TXT')).id).toBe(file.id);
  });

  it('moves deleted items to trash and renames on restore collision', async () => {
    const { vfsPromise } = setup();
    const vfs = await vfsPromise;
    const original = await vfs.createFile(vfs.rootId, 'diary.txt', 'first');

    const deleted = await vfs.deleteToTrash(original.id);
    expect(deleted.trashed).toBe(true);
    expect((await vfs.listTrash()).map((item) => item.id)).toContain(original.id);
    await expect(vfs.getNode(original.id)).rejects.toMatchObject({ code: 'not-found' });

    await vfs.createFile(vfs.rootId, 'diary.txt', 'replacement');
    const restored = await vfs.restore(original.id);
    expect(restored.id).toBe(original.id);
    expect(restored.name).toBe('diary (2).txt');
    expect(restored.trashed).toBe(false);
    expect((await vfs.listTrash()).some((item) => item.id === original.id)).toBe(false);
  });

  it('keeps permanent-delete tombstones across reopen with the same seed', async () => {
    const seed = [{
      id: 'story-photo', parentId: null, name: 'chair.jpg', kind: 'file' as const,
      content: 'seed image data', createdAt: 12, modifiedAt: 13,
    }];
    const { vfsPromise, persistence } = setup(seed);
    const vfs = await vfsPromise;
    await vfs.deleteToTrash('story-photo');
    await vfs.deletePermanently('story-photo');
    await vfs.close();

    const reopened = await createVfs({ seed, persistence, storyNow: () => 99 });
    await expect(reopened.getNode('story-photo')).rejects.toMatchObject({ code: 'not-found' });
    expect((await reopened.listDirectory(reopened.rootId)).some((item) => item.id === 'story-photo')).toBe(false);
  });

  it('writes player overrides without changing the read-only seed source', async () => {
    const seed = [{
      id: 'editable-seed', parentId: null, name: 'notes.txt', kind: 'file' as const,
      content: 'seed text', createdAt: 10, modifiedAt: 10,
    }];
    const { vfsPromise } = setup(seed);
    const vfs = await vfsPromise;
    const original = await vfs.getNode('editable-seed');
    const changed = await vfs.writeFile(original.id, 'player text', { expectedRevision: original.revision });
    const renamed = await vfs.rename(changed.id, 'renamed.txt', changed.revision);

    expect(renamed.id).toBe(original.id);
    expect(renamed.source).toBe('seed');
    expect((await vfs.readFile(renamed.id)).node.revision).toBe(original.revision + 2);
    await expect((await vfs.readFile(renamed.id)).content.text()).resolves.toBe('player text');

    const freshVfs = await createVfs({ seed, persistence: new MemoryPersistence(), storyNow: () => 20 });
    await expect((await freshVfs.readFile('editable-seed')).content.text()).resolves.toBe('seed text');
  });

  it('keeps protected seed content readable but immutable', async () => {
    const seed = [{
      id: 'master-recording', parentId: null, name: 'master.wav', kind: 'file' as const,
      content: 'master audio', createdAt: 100, modifiedAt: 100, protected: true,
    }];
    const { vfsPromise } = setup(seed);
    const vfs = await vfsPromise;
    const original = await vfs.getNode('master-recording');

    expect(original.source).toBe('seed');
    expect(original.isProtected).toBe(true);
    await expect((await vfs.readFile(original.id)).content.text()).resolves.toBe('master audio');
    await expect(vfs.writeFile(original.id, 'changed')).rejects.toMatchObject({ code: 'read-only' });
    await expect(vfs.rename(original.id, 'changed.wav')).rejects.toMatchObject({ code: 'read-only' });
    await expect(vfs.deleteToTrash(original.id)).rejects.toMatchObject({ code: 'read-only' });
    await expect((await vfs.readFile(original.id)).content.text()).resolves.toBe('master audio');
  });

  it('copies recursively and cuts by moving the original stable node', async () => {
    const { vfsPromise } = setup();
    const vfs = await vfsPromise;
    const source = await vfs.createDirectory(vfs.rootId, 'Source');
    const target = await vfs.createDirectory(vfs.rootId, 'Target');
    const original = await vfs.createFile(source.id, 'clip.wav', new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/wav' }), { mimeType: 'audio/wav', defaultAppId: 'sound-recorder' });
    expect(original.mimeType).toBe('audio/wav');

    await vfs.copy(source.id);
    const [copy] = await vfs.paste(target.id);
    expect(copy.id).not.toBe(source.id);
    const [copiedClip] = await vfs.listDirectory(copy.id);
    expect(copiedClip.id).not.toBe(original.id);
    expect(Array.from(new Uint8Array(await (await vfs.readFile(copiedClip.id)).content.arrayBuffer()))).toEqual([1, 2, 3]);

    await vfs.cut(original.id);
    const [moved] = await vfs.paste(target.id);
    expect(moved.id).toBe(original.id);
    expect(moved.parentId).toBe(target.id);
  });

  it.each(['copy', 'cut'] as const)('rejects %s into the source directory or any descendant without changing the volume', async (operation) => {
    const { vfsPromise, persistence } = setup();
    const vfs = await vfsPromise;
    const source = await vfs.createDirectory(vfs.rootId, 'Source');
    const child = await vfs.createDirectory(source.id, 'Child');
    const grandchild = await vfs.createDirectory(child.id, 'Grandchild');
    const file = await vfs.createFile(grandchild.id, 'notes.txt', 'keep this content');
    const before = await persistence.read();

    await vfs[operation](source.id);
    for (const destination of [source, child, grandchild]) {
      await expect(vfs.paste(destination.id)).rejects.toMatchObject({ code: 'invalid-operation' });
      expect(await persistence.read()).toEqual(before);
    }
    await expect((await vfs.readFile(file.id)).content.text()).resolves.toBe('keep this content');

    const target = await vfs.createDirectory(vfs.rootId, 'Target');
    const [pasted] = await vfs.paste(target.id);
    expect(pasted.parentId).toBe(target.id);
    expect(pasted.id === source.id).toBe(operation === 'cut');
  });

  it('uses the current session clock when the store reuses an existing volume', async () => {
    const { useVfsStore } = await import('./vfsStore');
    const previousState = useVfsStore.getState();
    let oldTime = 100;
    let resumedTime = 200;
    const vfs = await createVfs({ persistence: new MemoryPersistence(), storyNow: () => oldTime });
    const original = await vfs.createFile(vfs.rootId, 'notes.txt', 'saved before returning to title');
    useVfsStore.setState({ service: vfs, ready: true });

    try {
      await useVfsStore.getState().initialize(() => resumedTime);
      expect(useVfsStore.getState().service).toBe(vfs);
      const created = await vfs.createFile(vfs.rootId, 'after-continue.txt', 'new session');
      expect(created.createdAt).toBe(200);

      oldTime = 999;
      resumedTime = 250;
      const saved = await vfs.writeFile(original.id, 'edited after continuing');
      expect(saved.createdAt).toBe(100);
      expect(saved.modifiedAt).toBe(250);
      await expect((await vfs.readFile(original.id)).content.text()).resolves.toBe('edited after continuing');

      await useVfsStore.getState().initialize(() => 50);
      const restarted = await vfs.rename(original.id, 'renamed.txt');
      expect(restarted.modifiedAt).toBe(50);
    } finally {
      useVfsStore.setState(previousState);
      await vfs.close();
    }
  });

  it('returns structured errors for same-directory naming conflicts', async () => {
    const { vfsPromise } = setup();
    const vfs = await vfsPromise;
    const first = await vfs.createFile(vfs.rootId, 'note.txt', 'a');
    await vfs.createFile(vfs.rootId, 'other.txt', 'b');

    await expect(vfs.rename(first.id, 'OTHER.TXT')).rejects.toBeInstanceOf(VfsError);
    await expect(vfs.rename(first.id, 'OTHER.TXT')).rejects.toMatchObject({ code: 'already-exists' });
  });

  it('restarts a chapter by clearing player overlays and tombstones', async () => {
    const seed = [{ id:'seed-note', parentId:null, name:'note.txt', kind:'file' as const, content:'seed', createdAt:1, modifiedAt:1 }];
    const { vfsPromise } = setup(seed);
    const vfs = await vfsPromise;
    await vfs.writeFile('seed-note','player edit');
    const extra = await vfs.createFile(vfs.rootId,'extra.txt','player data');
    await vfs.deleteToTrash('seed-note');
    await vfs.resetToSeed();
    await expect((await vfs.readFile('seed-note')).content.text()).resolves.toBe('seed');
    expect((await vfs.listDirectory(vfs.rootId)).map((item)=>item.id)).toEqual(['seed-note']);
    await expect(vfs.getNode(extra.id)).rejects.toMatchObject({code:'not-found'});
    expect(await vfs.listTrash()).toHaveLength(0);
  });

  it('enforces virtual volume capacity and counts trashed files until permanent deletion', async () => {
    const persistence = new MemoryPersistence();
    let nextId = 0;
    const vfs = await createVfs({ volumeId:'C:', capacityBytes:4, seed:[], persistence, storyNow:()=>100, idFactory:()=>('capacity-'+(++nextId)) });
    const file = await vfs.createFile(vfs.rootId,'four.bin',new Uint8Array([1,2,3,4]));
    expect(await vfs.getVolumeInfo()).toMatchObject({volumeId:'C:',capacityBytes:4,usedBytes:4,freeBytes:0});
    await expect(vfs.createFile(vfs.rootId,'extra.bin','x')).rejects.toMatchObject({code:'disk-full'});
    await vfs.deleteToTrash(file.id);
    expect((await vfs.getVolumeInfo()).usedBytes).toBe(4);
    await vfs.deletePermanently(file.id);
    expect(await vfs.getVolumeInfo()).toMatchObject({usedBytes:0,freeBytes:4});
  });

});