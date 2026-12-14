import { openDB, type DBSchema } from 'idb';

export type NodeId = string;
export type VfsNodeKind = 'file' | 'directory';
export type VfsNodeSource = 'seed' | 'player' | 'system';
export type VfsContent = Blob | string | ArrayBuffer | Uint8Array;

export interface TrashOrigin {
  parentId: NodeId;
  name: string;
  deletedAt: number;
}

export interface VfsEntry {
  id: NodeId;
  volumeId: string;
  parentId: NodeId | null;
  name: string;
  kind: VfsNodeKind;
  mimeType?: string;
  sizeBytes: number;
  createdAt: number;
  modifiedAt: number;
  revision: number;
  source: VfsNodeSource;
  isProtected: boolean;
  trashed: boolean;
  defaultAppId?: string;
  trashOrigin?: TrashOrigin;
}

export interface VfsVolumeInfo { volumeId: string; capacityBytes: number; usedBytes: number; freeBytes: number; }

export interface SeedNode {
  id: NodeId;
  parentId: NodeId | null;
  name: string;
  kind: VfsNodeKind;
  content?: VfsContent;
  mimeType?: string;
  defaultAppId?: string;
  createdAt?: number;
  modifiedAt?: number;
  revision?: number;
  protected?: boolean;
}

export interface VfsFileDefaultMigration {
  id: NodeId;
  from: { parentId: NodeId; name: string; text: string; mimeType: string; defaultAppId: string };
  to: { name?: string; text?: string };
}

export interface CreateFileOptions {
  mimeType?: string;
  defaultAppId?: string;
  protected?: boolean;
}

export interface WriteFileOptions {
  mimeType?: string;
  expectedRevision?: number;
}

export interface RestoreOptions {
  /** Defaults to renaming the restored item with a numbered suffix. */
  onConflict?: 'rename' | 'error';
}

interface StoredNode {
  id: NodeId;
  volumeId: string;
  parentId: NodeId;
  name: string;
  kind: VfsNodeKind;
  content?: Blob;
  mimeType?: string;
  defaultAppId?: string;
  createdAt: number;
  modifiedAt: number;
  revision: number;
  protected: boolean;
  trashed: boolean;
  trashOrigin?: TrashOrigin;
}

export interface PersistedVfsState {
  schemaVersion: 1;
  nodes: Record<NodeId, StoredNode>;
  tombstones: Record<NodeId, { deletedAt: number }>;
}

export interface VfsPersistence {
  read(): Promise<PersistedVfsState>;
  transact<Result>(
    mutate: (current: PersistedVfsState) => { state: PersistedVfsState; result: Result },
  ): Promise<Result>;
  close(): void | Promise<void>;
}

export type VfsErrorCode =
  | 'not-found'
  | 'not-directory'
  | 'is-directory'
  | 'already-exists'
  | 'invalid-name'
  | 'read-only'
  | 'invalid-operation'
  | 'conflict'
  | 'storage-unavailable'
  | 'disk-full'
  | 'incompatible-storage'
  | 'invalid-seed';

export class VfsError extends Error {
  readonly code: VfsErrorCode;

  constructor(code: VfsErrorCode, message: string) {
    super(message);
    this.name = 'VfsError';
    this.code = code;
  }
}

export interface VfsOptions {
  /** IndexedDB database name; give each save slot its own stable name. */
  databaseName?: string;
  /** Virtual volume label; defaults to C:. */
  volumeId?: string;
  /** Virtual drive quota in bytes; defaults to a 40 GiB XP system disk. */
  capacityBytes?: number;
  seed?: readonly SeedNode[];
  /** Supplies game/story time in milliseconds. This module never uses wall-clock time for story metadata. */
  storyNow: () => number;
  /** Optional deterministic ID source for tests and replay tooling. */
  idFactory?: () => string;
  /** Optional adapter for tests or a host-managed persistence layer. */
  persistence?: VfsPersistence;
}

export const DEFAULT_FILE_ASSOCIATIONS: Readonly<Record<string, { mimeType: string; appId: string }>> =
  Object.freeze({
    '.txt': { mimeType: 'text/plain', appId: 'notepad' },
    '.log': { mimeType: 'text/plain', appId: 'notepad' },
    '.ini': { mimeType: 'text/plain', appId: 'notepad' },
    '.rtf': { mimeType: 'application/rtf', appId: 'wordpad' },
    '.jpg': { mimeType: 'image/jpeg', appId: 'image-viewer' },
    '.jpeg': { mimeType: 'image/jpeg', appId: 'image-viewer' },
    '.png': { mimeType: 'image/png', appId: 'image-viewer' },
    '.gif': { mimeType: 'image/gif', appId: 'image-viewer' },
    '.bmp': { mimeType: 'image/bmp', appId: 'image-viewer' },
    '.wav': { mimeType: 'audio/wav', appId: 'sound-recorder' },
    '.mp3': { mimeType: 'audio/mpeg', appId: 'media-player' },
    '.doc': { mimeType: 'application/msword', appId: 'wordpad' },
    '.xls': { mimeType: 'application/vnd.ms-excel', appId: 'spreadsheet' },
    '.ppt': { mimeType: 'application/vnd.ms-powerpoint', appId: 'presentation' },
  });

const DATABASE_VERSION = 1;
const STORE_NAME = 'filesystem';
const STATE_KEY = 'current';
const UNKNOWN_MIME = 'application/octet-stream';

interface VfsDatabase extends DBSchema {
  filesystem: {
    key: string;
    value: PersistedVfsState;
  };
}

interface ClipboardState {
  mode: 'copy' | 'cut';
  ids: NodeId[];
}

interface VfsConstructionOptions {
  volumeId: string;
  capacityBytes: number;
  rootId: NodeId;
  seedNodes: Map<NodeId, StoredNode>;
  storyNow: () => number;
  idFactory: () => string;
  persistence: VfsPersistence;
}

function emptyState(): PersistedVfsState {
  return { schemaVersion: 1, nodes: {}, tombstones: {} };
}

function cloneState(state: PersistedVfsState): PersistedVfsState {
  return {
    schemaVersion: state.schemaVersion,
    nodes: { ...state.nodes },
    tombstones: { ...state.tombstones },
  };
}

function assertState(state: PersistedVfsState): void {
  if (state.schemaVersion !== 1 || !state.nodes || !state.tombstones) {
    throw new VfsError('incompatible-storage', 'The saved virtual file system uses an unsupported schema.');
  }
}

/** Read only the saved overlay of a previous virtual volume. Do not initialize
 * or migrate a missing drive just because a later chapter checks for it. */
export async function readSavedVolume(databaseName: string): Promise<PersistedVfsState | undefined> {
  const db = await openDB<VfsDatabase>(databaseName, undefined, { upgrade: (_db, _old, _next, tx) => tx.abort() });
  try {
    const stored = await db.get(STORE_NAME, STATE_KEY);
    if (stored) assertState(stored);
    return stored;
  } finally {
    db.close();
  }
}

function createIndexedDbPersistence(databaseName: string): VfsPersistence {
  if (typeof indexedDB === 'undefined') {
    throw new VfsError('storage-unavailable', 'IndexedDB is unavailable in this environment.');
  }

  const database = openDB<VfsDatabase>(databaseName, DATABASE_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    },
  });

  return {
    async read() {
      const db = await database;
      const stored = await db.get(STORE_NAME, STATE_KEY);
      const state = stored ? cloneState(stored) : emptyState();
      assertState(state);
      return state;
    },
    async transact<Result>(mutate: (current: PersistedVfsState) => { state: PersistedVfsState; result: Result }) {
      const db = await database;
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const stored = await transaction.store.get(STATE_KEY);
      const outcome = mutate(cloneState(stored ?? emptyState()));
      assertState(outcome.state);
      await transaction.store.put(outcome.state, STATE_KEY);
      await transaction.done;
      return outcome.result;
    },
    close() {
      void database.then((db) => db.close());
    },
  };
}

function normalizeVolumeId(volumeId: string | undefined): string {
  const raw = (volumeId ?? 'C:').trim().replace(/:+$/, '');
  if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(raw)) {
    throw new VfsError('invalid-operation', 'The virtual volume label is invalid.');
  }
  return raw + ':';
}

function associationForName(name: string): { mimeType: string; appId: string } | undefined {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return undefined;
  return DEFAULT_FILE_ASSOCIATIONS[name.slice(dot).toLowerCase()];
}

function toBlob(content: VfsContent | undefined, mimeType: string): Blob {
  if (content instanceof Blob) {
    return content.type === mimeType ? content : new Blob([content], { type: mimeType });
  }
  if (typeof content === 'string') return new Blob([content], { type: mimeType });
  if (content instanceof Uint8Array) {
    const copy = new Uint8Array(content.byteLength);
    copy.set(content);
    return new Blob([copy.buffer], { type: mimeType });
  }
  if (content instanceof ArrayBuffer) return new Blob([content], { type: mimeType });
  return new Blob([], { type: mimeType });
}

function validateName(name: string): void {
  if (!name || !name.trim() || name === '.' || name === '..') {
    throw new VfsError('invalid-name', 'A file or directory name is required.');
  }
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(name) || /[. ]$/.test(name)) {
    throw new VfsError('invalid-name', 'The name contains characters not allowed by the virtual file system.');
  }
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(name)) {
    throw new VfsError('invalid-name', 'The name is reserved by the virtual operating system.');
  }
}

function sameName(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase();
}

function splitFileSuffix(name: string, kind: VfsNodeKind): { stem: string; suffix: string } {
  if (kind !== 'file') return { stem: name, suffix: '' };
  const dot = name.lastIndexOf('.');
  return dot > 0 ? { stem: name.slice(0, dot), suffix: name.slice(dot) } : { stem: name, suffix: '' };
}

function idsFrom(ids: NodeId | readonly NodeId[]): NodeId[] {
  const list = typeof ids === 'string' ? [ids] : [...ids];
  return [...new Set(list)];
}

function defaultIdFactory(): string {
  const cryptoSource = globalThis.crypto;
  if (cryptoSource && typeof cryptoSource.randomUUID === 'function') return 'node-' + cryptoSource.randomUUID();
  return 'node-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}

function prepareSeed(seed: readonly SeedNode[], volumeId: string, rootId: NodeId): Map<NodeId, StoredNode> {
  const nodes = new Map<NodeId, StoredNode>();
  for (const item of seed) {
    if (!item.id || item.id === rootId || nodes.has(item.id)) {
      throw new VfsError('invalid-seed', 'Seed node ID is missing or duplicated: ' + item.id);
    }
    validateName(item.name);
    const mimeType = item.mimeType ?? associationForName(item.name)?.mimeType ?? UNKNOWN_MIME;
    const createdAt = item.createdAt ?? 0;
    const modifiedAt = item.modifiedAt ?? createdAt;
    const revision = item.revision ?? 1;
    if (!Number.isFinite(createdAt) || !Number.isFinite(modifiedAt) || !Number.isInteger(revision) || revision < 1) {
      throw new VfsError('invalid-seed', 'Seed node has invalid story metadata: ' + item.id);
    }
    if (item.kind === 'directory' && item.content !== undefined) {
      throw new VfsError('invalid-seed', 'Directory seed cannot carry file content: ' + item.id);
    }
    nodes.set(item.id, {
      id: item.id,
      volumeId,
      parentId: item.parentId ?? rootId,
      name: item.name,
      kind: item.kind,
      content: item.kind === 'file' ? toBlob(item.content, mimeType) : undefined,
      mimeType: item.mimeType,
      defaultAppId: item.defaultAppId,
      createdAt,
      modifiedAt,
      revision,
      protected: item.protected ?? false,
      trashed: false,
    });
  }

  const siblingNames = new Set<string>();
  for (const node of nodes.values()) {
    if (node.parentId !== rootId && nodes.get(node.parentId)?.kind !== 'directory') {
      throw new VfsError('invalid-seed', 'Seed node has a missing or non-directory parent: ' + node.id);
    }
    const key = node.parentId.toLowerCase() + '\u0000' + node.name.toLowerCase();
    if (siblingNames.has(key)) throw new VfsError('invalid-seed', 'Seed sibling names collide: ' + node.name);
    siblingNames.add(key);

    const visited = new Set<NodeId>([node.id]);
    let parentId = node.parentId;
    while (parentId !== rootId) {
      if (visited.has(parentId)) throw new VfsError('invalid-seed', 'Seed directory cycle includes: ' + node.id);
      visited.add(parentId);
      const parent = nodes.get(parentId);
      if (!parent) break;
      parentId = parent.parentId;
    }
  }
  return nodes;
}

export async function createVfs(options: VfsOptions): Promise<VirtualFileSystem> {
  if (typeof options.storyNow !== 'function') {
    throw new VfsError('invalid-operation', 'A game story clock must be supplied.');
  }
  const volumeId = normalizeVolumeId(options.volumeId);
  const capacityBytes = options.capacityBytes ?? 40 * 1024 * 1024 * 1024;
  if (!Number.isSafeInteger(capacityBytes) || capacityBytes <= 0) throw new VfsError('invalid-operation', 'The virtual volume capacity must be a positive safe integer.');
  const rootId = 'vfs-root:' + volumeId.toLowerCase();
  const seedNodes = prepareSeed(options.seed ?? [], volumeId, rootId);
  const seedBytes = [...seedNodes.values()].reduce((total, node) => total + (node.kind === 'file' ? node.content?.size ?? 0 : 0), 0);
  if (seedBytes > capacityBytes) throw new VfsError('disk-full', 'The chapter seed exceeds the capacity of ' + volumeId + '.');
  const persistence = options.persistence ?? createIndexedDbPersistence(options.databaseName ?? 'game-vfs');
  const vfs = new VirtualFileSystem({
    volumeId,
    capacityBytes,
    rootId,
    seedNodes,
    storyNow: options.storyNow,
    idFactory: options.idFactory ?? defaultIdFactory,
    persistence,
  });
  await persistence.transact((state) => ({ state, result: undefined }));
  return vfs;
}

export class VirtualFileSystem {
  readonly volumeId: string;
  readonly capacityBytes: number;
  readonly rootId: NodeId;
  private readonly seedNodes: Map<NodeId, StoredNode>;
  private storyNow: () => number;
  private readonly idFactory: () => string;
  private readonly persistence: VfsPersistence;
  private clipboard: ClipboardState | null = null;

  constructor(options: VfsConstructionOptions) {
    this.volumeId = options.volumeId;
    this.capacityBytes = options.capacityBytes;
    this.rootId = options.rootId;
    this.seedNodes = options.seedNodes;
    this.storyNow = options.storyNow;
    this.idFactory = options.idFactory;
    this.persistence = options.persistence;
  }

  /** Reuse the mounted volume with the current session's clock. */
  setStoryNow(storyNow: () => number): void {
    if (typeof storyNow !== 'function') {
      throw new VfsError('invalid-operation', 'A game story clock must be supplied.');
    }
    this.storyNow = storyNow;
  }

  async close(): Promise<void> {
    await this.persistence.close();
  }

  /**
   * Upgrade exact shipped defaults without replaying player writes, moves or deletes.
   * Blob comparison happens before the IDB transaction; the transaction rechecks every
   * node metadata and revision so a concurrent player write always wins.
   */
  async migrateFileDefaults(migrations: readonly VfsFileDefaultMigration[]): Promise<NodeId[]> {
    const observed = await this.readState();
    const candidates: Array<{ node: StoredNode; migration: VfsFileDefaultMigration }> = [];
    for (const migration of migrations) {
      const node = this.findNode(observed, migration.id);
      if (!node || node.kind !== 'file' || node.protected || node.trashed || node.trashOrigin) continue;
      const entry = this.toEntry(node);
      if (node.parentId !== migration.from.parentId || node.name !== migration.from.name || entry.mimeType !== migration.from.mimeType || entry.defaultAppId !== migration.from.defaultAppId) continue;
      if (migration.to.name === undefined && migration.to.text === undefined) continue;
      if ((node.content?.size ?? 0) !== new Blob([migration.from.text]).size || await (node.content ?? new Blob()).text() !== migration.from.text) continue;
      candidates.push({ node, migration });
    }
    if (!candidates.length) return [];

    const sameObservedNode = (current: StoredNode, previous: StoredNode): boolean =>
      current.id === previous.id && current.volumeId === previous.volumeId && current.parentId === previous.parentId &&
      current.name === previous.name && current.kind === previous.kind && current.mimeType === previous.mimeType &&
      current.defaultAppId === previous.defaultAppId && current.createdAt === previous.createdAt &&
      current.modifiedAt === previous.modifiedAt && current.revision === previous.revision &&
      current.protected === previous.protected && current.trashed === previous.trashed && !current.trashOrigin &&
      (current.content?.size ?? 0) === (previous.content?.size ?? 0) && current.content?.type === previous.content?.type;
    return this.updateState(state => {
      const changed: NodeId[] = [];
      for (const { node: previous, migration } of candidates) {
        const current = this.findNode(state, previous.id);
        if (!current || !sameObservedNode(current, previous)) continue;
        const name = migration.to.name ?? current.name;
        if (name !== current.name && this.nameExists(state, current.parentId, name, current.id)) continue;
        const content = migration.to.text === undefined ? current.content : toBlob(migration.to.text, this.toEntry(current).mimeType ?? UNKNOWN_MIME);
        if (name === current.name && migration.to.text === undefined) continue;
        // This is a shipped-default compatibility update, not a player edit.
        state.nodes[current.id] = { ...current, name, content };
        changed.push(current.id);
      }
      return changed;
    });
  }

  /** Explicitly restarts this chapter: clear player overlays and tombstones, leaving immutable seed data as the source layer. */
  async resetToSeed(): Promise<void> {
    await this.persistence.transact(() => ({ state: emptyState(), result: undefined }));
    this.clipboard = null;
  }

  async getVolumeInfo(): Promise<VfsVolumeInfo> {
    const state = await this.readState();
    const usedBytes = this.usedBytes(state);
    return { volumeId: this.volumeId, capacityBytes: this.capacityBytes, usedBytes, freeBytes: Math.max(0, this.capacityBytes - usedBytes) };
  }

  async getNode(id: NodeId): Promise<VfsEntry> {
    const state = await this.readState();
    return this.toEntry(this.requireNode(state, id));
  }

  async listDirectory(directoryId: NodeId = this.rootId): Promise<VfsEntry[]> {
    const state = await this.readState();
    const directory = this.requireNode(state, directoryId);
    if (directory.kind !== 'directory') throw new VfsError('not-directory', 'Node is not a directory: ' + directoryId);
    return this.children(state, directoryId).map((node) => this.toEntry(node));
  }

  async enumerate(directoryId: NodeId = this.rootId): Promise<VfsEntry[]> {
    return this.listDirectory(directoryId);
  }

  async listTrash(): Promise<VfsEntry[]> {
    const state = await this.readState();
    return this.allNodes(state, true)
      .filter((node) => node.trashed && node.trashOrigin !== undefined)
      .sort((left, right) => left.trashOrigin!.deletedAt - right.trashOrigin!.deletedAt || left.name.localeCompare(right.name))
      .map((node) => this.toEntry(node));
  }

  async resolvePath(path: string, baseId: NodeId = this.rootId): Promise<VfsEntry> {
    const state = await this.readState();
    const raw = path.trim();
    if (!raw) return this.toEntry(this.requireNode(state, baseId));

    let currentId = baseId;
    let remainder = raw;
    const driveMatch = /^([^\\/]+):(?:[\\/]*)/.exec(raw);
    if (driveMatch) {
      if (!sameName(driveMatch[1] + ':', this.volumeId)) {
        throw new VfsError('not-found', 'Virtual volume does not exist: ' + driveMatch[1] + ':');
      }
      currentId = this.rootId;
      remainder = raw.slice(driveMatch[0].length);
    } else if (/^[\\/]/.test(raw)) {
      currentId = this.rootId;
      remainder = raw.replace(/^[\\/]+/, '');
    }

    const components = remainder.split(/[\\/]+/).filter(Boolean);
    for (const component of components) {
      const current = this.requireNode(state, currentId);
      if (current.kind !== 'directory') throw new VfsError('not-directory', 'Path component is not a directory: ' + current.name);
      if (component === '.') continue;
      if (component === '..') {
        currentId = current.parentId ?? this.rootId;
        continue;
      }
      const match = this.children(state, currentId).find((node) => sameName(node.name, component));
      if (!match) throw new VfsError('not-found', 'Virtual path does not exist: ' + path);
      currentId = match.id;
    }
    return this.toEntry(this.requireNode(state, currentId));
  }

  async getPath(id: NodeId): Promise<string> {
    const state = await this.readState();
    let current = this.requireNode(state, id);
    if (current.id === this.rootId) return this.volumeId + '\\';
    const components: string[] = [];
    const visited = new Set<NodeId>();
    while (current.id !== this.rootId) {
      if (visited.has(current.id)) throw new VfsError('incompatible-storage', 'A directory cycle was found in persisted VFS data.');
      visited.add(current.id);
      components.unshift(current.name);
      if (!current.parentId) throw new VfsError('incompatible-storage', 'A VFS node is detached from its volume root.');
      current = this.requireNode(state, current.parentId);
    }
    return this.volumeId + '\\' + components.join('\\');
  }

  async readFile(id: NodeId): Promise<{ node: VfsEntry; content: Blob }> {
    const state = await this.readState();
    const node = this.requireNode(state, id);
    if (node.kind !== 'file') throw new VfsError('is-directory', 'Cannot read a directory as a file: ' + id);
    const entry = this.toEntry(node);
    const content = node.content ?? new Blob([], { type: entry.mimeType });
    return {
      node: entry,
      content: content.type === entry.mimeType ? content : new Blob([content], { type: entry.mimeType }),
    };
  }

  async createDirectory(parentId: NodeId, name: string): Promise<VfsEntry> {
    validateName(name);
    return this.updateState((state) => {
      const parent = this.requireNode(state, parentId);
      this.requireContainerWritable(parent);
      if (parent.kind !== 'directory') throw new VfsError('not-directory', 'Parent is not a directory: ' + parentId);
      this.assertNameAvailable(state, parentId, name);
      const now = this.now();
      const node: StoredNode = {
        id: this.newId(state), volumeId: this.volumeId, parentId, name, kind: 'directory',
        createdAt: now, modifiedAt: now, revision: 1, protected: false, trashed: false,
      };
      state.nodes[node.id] = node;
      return this.toEntry(node);
    });
  }

  async createFile(parentId: NodeId, name: string, content: VfsContent = '', options: CreateFileOptions = {}): Promise<VfsEntry> {
    validateName(name);
    return this.updateState((state) => {
      const parent = this.requireNode(state, parentId);
      this.requireContainerWritable(parent);
      if (parent.kind !== 'directory') throw new VfsError('not-directory', 'Parent is not a directory: ' + parentId);
      this.assertNameAvailable(state, parentId, name);
      const association = associationForName(name);
      const mimeType = options.mimeType ?? association?.mimeType ?? UNKNOWN_MIME;
      const now = this.now();
      const node: StoredNode = {
        id: this.newId(state), volumeId: this.volumeId, parentId, name, kind: 'file',
        content: toBlob(content, mimeType), mimeType: options.mimeType,
        defaultAppId: options.defaultAppId,
        createdAt: now, modifiedAt: now, revision: 1, protected: options.protected ?? false, trashed: false,
      };
      state.nodes[node.id] = node;
      return this.toEntry(node);
    });
  }

  async writeFile(id: NodeId, content: VfsContent, options: WriteFileOptions = {}): Promise<VfsEntry> {
    return this.updateState((state) => {
      const node = this.requireNode(state, id);
      this.requireWritable(node);
      this.assertExpectedRevision(node, options.expectedRevision);
      if (node.kind !== 'file') throw new VfsError('is-directory', 'Cannot write a directory: ' + id);
      const currentEntry = this.toEntry(node);
      const mimeType = options.mimeType ?? currentEntry.mimeType ?? UNKNOWN_MIME;
      const updated: StoredNode = {
        ...node,
        content: toBlob(content, mimeType),
        mimeType: options.mimeType ?? node.mimeType,
        modifiedAt: this.now(),
        revision: node.revision + 1,
      };
      state.nodes[id] = updated;
      return this.toEntry(updated);
    });
  }

  async rename(id: NodeId, newName: string, expectedRevision?: number): Promise<VfsEntry> {
    validateName(newName);
    return this.updateState((state) => {
      const node = this.requireNode(state, id);
      this.requireWritable(node);
      this.assertExpectedRevision(node, expectedRevision);
      if (node.id === this.rootId) throw new VfsError('read-only', 'The virtual volume root cannot be renamed.');
      const parent = this.requireNode(state, node.parentId);
      this.requireContainerWritable(parent);
      this.assertNameAvailable(state, node.parentId, newName, node.id);
      if (node.name === newName) return this.toEntry(node);
      const updated = { ...node, name: newName, modifiedAt: this.now(), revision: node.revision + 1 };
      state.nodes[id] = updated;
      return this.toEntry(updated);
    });
  }

  async deleteToTrash(id: NodeId): Promise<VfsEntry> {
    return this.updateState((state) => {
      const node = this.requireNode(state, id);
      if (node.id === this.rootId) throw new VfsError('read-only', 'The virtual volume root cannot be deleted.');
      this.requireWritable(node);
      const parent = this.requireNode(state, node.parentId);
      this.requireContainerWritable(parent);
      const members = this.collectActiveSubtree(state, id);
      if (members.some((member) => member.protected)) {
        throw new VfsError('read-only', 'A protected seed item prevents deleting this directory.');
      }
      const now = this.now();
      for (const member of members) {
        state.nodes[member.id] = {
          ...member,
          trashed: true,
          trashOrigin: member.id === id ? { parentId: node.parentId, name: node.name, deletedAt: now } : undefined,
          modifiedAt: now,
          revision: member.revision + 1,
        };
      }
      return this.toEntry(state.nodes[id]);
    });
  }

  async restore(id: NodeId, options: RestoreOptions = {}): Promise<VfsEntry> {
    return this.updateState((state) => {
      const node = this.requireNode(state, id, true);
      if (!node.trashed || !node.trashOrigin) throw new VfsError('invalid-operation', 'Only a top-level recycle-bin item can be restored.');
      this.requireWritable(node);
      const oldParent = this.findNode(state, node.trashOrigin.parentId);
      const parentId = oldParent?.kind === 'directory' && !oldParent.trashed ? oldParent.id : this.rootId;
      const parent = this.requireNode(state, parentId);
      this.requireContainerWritable(parent);
      const requestedName = node.trashOrigin.name;
      const conflict = this.nameExists(state, parentId, requestedName, id);
      if (conflict && options.onConflict === 'error') {
        throw new VfsError('already-exists', 'A file or directory named ' + requestedName + ' already exists.');
      }
      const restoredName = conflict ? this.uniqueName(state, parentId, requestedName, node.kind, id) : requestedName;
      const members = this.collectTrashGroup(state, id);
      const now = this.now();
      for (const member of members) {
        const isRoot = member.id === id;
        state.nodes[member.id] = {
          ...member,
          parentId: isRoot ? parentId : member.parentId,
          name: isRoot ? restoredName : member.name,
          trashed: false,
          trashOrigin: undefined,
          modifiedAt: now,
          revision: member.revision + 1,
        };
      }
      return this.toEntry(state.nodes[id]);
    });
  }

  async deletePermanently(id: NodeId): Promise<void> {
    await this.updateState((state) => {
      const node = this.requireNode(state, id, true);
      if (!node.trashed || !node.trashOrigin) throw new VfsError('invalid-operation', 'Only a top-level recycle-bin item can be permanently deleted.');
      this.requireWritable(node);
      const members = this.collectTrashGroup(state, id);
      const deletedAt = this.now();
      for (const member of members) {
        state.tombstones[member.id] = { deletedAt };
        delete state.nodes[member.id];
      }
      return undefined;
    });
  }

  async clearTrash(): Promise<number> {
    return this.updateState((state) => {
      const roots = this.allNodes(state, true).filter((node) => node.trashed && node.trashOrigin !== undefined);
      const ids = roots.map((node) => node.id);
      for (const id of ids) {
        const node = this.requireNode(state, id, true);
        this.requireWritable(node);
        const members = this.collectTrashGroup(state, id);
        const deletedAt = this.now();
        for (const member of members) {
          state.tombstones[member.id] = { deletedAt };
          delete state.nodes[member.id];
        }
      }
      return ids.length;
    });
  }

  async copy(ids: NodeId | readonly NodeId[]): Promise<void> {
    const state = await this.readState();
    const roots = this.normalizeRoots(state, idsFrom(ids));
    if (roots.length === 0) throw new VfsError('invalid-operation', 'Select at least one virtual file or directory.');
    this.clipboard = { mode: 'copy', ids: roots };
  }

  async cut(ids: NodeId | readonly NodeId[]): Promise<void> {
    const state = await this.readState();
    const roots = this.normalizeRoots(state, idsFrom(ids));
    if (roots.length === 0) throw new VfsError('invalid-operation', 'Select at least one virtual file or directory.');
    for (const id of roots) this.requireWritable(this.requireNode(state, id));
    this.clipboard = { mode: 'cut', ids: roots };
  }

  clearClipboard(): void {
    this.clipboard = null;
  }

  async paste(directoryId: NodeId): Promise<VfsEntry[]> {
    const clipboard = this.clipboard;
    if (!clipboard) throw new VfsError('invalid-operation', 'The virtual clipboard is empty.');
    const entries = await this.updateState((state) => {
      const destination = this.requireNode(state, directoryId);
      this.requireContainerWritable(destination);
      if (destination.kind !== 'directory') throw new VfsError('not-directory', 'Paste destination is not a directory: ' + directoryId);
      const now = this.now();
      const pasted: StoredNode[] = [];

      if (clipboard.mode === 'cut') {
        for (const id of clipboard.ids) {
          const node = this.requireNode(state, id);
          this.requireWritable(node);
          if (node.id === directoryId || this.isDescendantOf(state, directoryId, node.id)) {
            throw new VfsError('invalid-operation', 'A directory cannot be moved inside itself.');
          }
          const oldParent = this.requireNode(state, node.parentId);
          this.requireContainerWritable(oldParent);
          if (node.parentId === directoryId) {
            pasted.push(node);
            continue;
          }
          const newName = this.uniqueName(state, directoryId, node.name, node.kind, node.id);
          const moved = { ...node, parentId: directoryId, name: newName, modifiedAt: now, revision: node.revision + 1 };
          state.nodes[id] = moved;
          pasted.push(moved);
        }
      } else {
        for (const id of clipboard.ids) {
          const node = this.requireNode(state, id);
          if (node.id === directoryId || this.isDescendantOf(state, directoryId, node.id)) {
            throw new VfsError('invalid-operation', 'A directory cannot be copied inside itself.');
          }
          const newName = this.uniqueName(state, directoryId, node.name, node.kind);
          pasted.push(this.copySubtree(state, node, directoryId, newName, now));
        }
      }
      return pasted.map((node) => this.toEntry(node));
    });
    if (clipboard.mode === 'cut') this.clipboard = null;
    return entries;
  }

  private async readState(): Promise<PersistedVfsState> {
    const state = await this.persistence.read();
    assertState(state);
    return state;
  }

  private usedBytes(state: PersistedVfsState): number {
    return this.allNodes(state, true).reduce((total, node) => total + (node.kind === 'file' ? node.content?.size ?? 0 : 0), 0);
  }

  private async updateState<Result>(mutate: (state: PersistedVfsState) => Result): Promise<Result> {
    return this.persistence.transact((current) => {
      assertState(current);
      const state = cloneState(current);
      const result = mutate(state);
      const usedBytes = this.usedBytes(state);
      if (usedBytes > this.capacityBytes) throw new VfsError('disk-full', 'There is not enough space on ' + this.volumeId + '.');
      return { state, result };
    });
  }

  private rootNode(): StoredNode {
    return {
      id: this.rootId,
      volumeId: this.volumeId,
      parentId: this.rootId,
      name: this.volumeId,
      kind: 'directory',
      createdAt: 0,
      modifiedAt: 0,
      revision: 1,
      protected: true,
      trashed: false,
    };
  }

  private findNode(state: PersistedVfsState, id: NodeId, includeTrashed = false): StoredNode | undefined {
    if (id === this.rootId) return this.rootNode();
    if (Object.prototype.hasOwnProperty.call(state.tombstones, id)) return undefined;
    const node = state.nodes[id] ?? this.seedNodes.get(id);
    if (!node || (node.trashed && !includeTrashed)) return undefined;
    return node;
  }

  private requireNode(state: PersistedVfsState, id: NodeId, includeTrashed = false): StoredNode {
    const node = this.findNode(state, id, includeTrashed);
    if (!node) throw new VfsError('not-found', 'Virtual file or directory does not exist: ' + id);
    return node;
  }

  private allNodes(state: PersistedVfsState, includeTrashed = false): StoredNode[] {
    const ids = new Set<NodeId>([...this.seedNodes.keys(), ...Object.keys(state.nodes)]);
    const nodes: StoredNode[] = [];
    for (const id of ids) {
      const node = this.findNode(state, id, includeTrashed);
      if (node) nodes.push(node);
    }
    return nodes;
  }

  private children(state: PersistedVfsState, parentId: NodeId): StoredNode[] {
    return this.allNodes(state)
      .filter((node) => node.parentId === parentId && !node.trashed)
      .sort((left, right) => {
        if (left.kind !== right.kind) return left.kind === 'directory' ? -1 : 1;
        const a = left.name.toLowerCase();
        const b = right.name.toLowerCase();
        return a < b ? -1 : a > b ? 1 : 0;
      });
  }

  private toEntry(node: StoredNode): VfsEntry {
    const association = node.kind === 'file' ? associationForName(node.name) : undefined;
    return {
      id: node.id,
      volumeId: node.volumeId,
      parentId: node.id === this.rootId ? null : node.parentId,
      name: node.name,
      kind: node.kind,
      mimeType: node.kind === 'file' ? node.mimeType ?? association?.mimeType ?? UNKNOWN_MIME : undefined,
      sizeBytes: node.kind === 'file' ? node.content?.size ?? 0 : 0,
      createdAt: node.createdAt,
      modifiedAt: node.modifiedAt,
      revision: node.revision,
      source: node.id === this.rootId ? 'system' : this.seedNodes.has(node.id) ? 'seed' : 'player',
      isProtected: node.protected,
      trashed: node.trashed,
      defaultAppId: node.kind === 'file' ? node.defaultAppId ?? association?.appId : undefined,
      trashOrigin: node.trashOrigin ? { ...node.trashOrigin } : undefined,
    };
  }

  private requireContainerWritable(node: StoredNode): void {
    if (node.id !== this.rootId) this.requireWritable(node);
  }

  private requireWritable(node: StoredNode): void {
    if (node.protected || node.id === this.rootId) {
      throw new VfsError('read-only', 'This virtual item is protected from player changes: ' + node.name);
    }
  }

  private assertExpectedRevision(node: StoredNode, expectedRevision: number | undefined): void {
    if (expectedRevision !== undefined && expectedRevision !== node.revision) {
      throw new VfsError('conflict', 'The file changed since it was opened.');
    }
  }

  private nameExists(state: PersistedVfsState, parentId: NodeId, name: string, exceptId?: NodeId): boolean {
    return this.children(state, parentId).some((node) => node.id !== exceptId && sameName(node.name, name));
  }

  private assertNameAvailable(state: PersistedVfsState, parentId: NodeId, name: string, exceptId?: NodeId): void {
    if (this.nameExists(state, parentId, name, exceptId)) {
      throw new VfsError('already-exists', 'A file or directory named ' + name + ' already exists.');
    }
  }

  private uniqueName(state: PersistedVfsState, parentId: NodeId, name: string, kind: VfsNodeKind, exceptId?: NodeId): string {
    if (!this.nameExists(state, parentId, name, exceptId)) return name;
    const parts = splitFileSuffix(name, kind);
    for (let suffix = 2; suffix < 100000; suffix += 1) {
      const candidate = parts.stem + ' (' + suffix + ')' + parts.suffix;
      if (!this.nameExists(state, parentId, candidate, exceptId)) return candidate;
    }
    throw new VfsError('conflict', 'Could not allocate a unique virtual name for: ' + name);
  }

  private now(): number {
    const value = this.storyNow();
    if (!Number.isFinite(value)) throw new VfsError('invalid-operation', 'The game story clock returned a non-finite time.');
    return value;
  }

  private newId(state: PersistedVfsState): NodeId {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const id = this.idFactory();
      if (id && id !== this.rootId && !this.seedNodes.has(id) && !Object.prototype.hasOwnProperty.call(state.nodes, id) && !Object.prototype.hasOwnProperty.call(state.tombstones, id)) {
        return id;
      }
    }
    throw new VfsError('conflict', 'The node ID factory did not produce a unique ID.');
  }

  private collectActiveSubtree(state: PersistedVfsState, rootId: NodeId): StoredNode[] {
    const members: StoredNode[] = [];
    const queue = [rootId];
    while (queue.length > 0) {
      const parentId = queue.shift()!;
      const parent = this.requireNode(state, parentId);
      members.push(parent);
      for (const child of this.children(state, parentId)) queue.push(child.id);
    }
    return members;
  }

  private collectTrashGroup(state: PersistedVfsState, rootId: NodeId): StoredNode[] {
    const members: StoredNode[] = [];
    const queue = [rootId];
    while (queue.length > 0) {
      const parentId = queue.shift()!;
      const parent = this.requireNode(state, parentId, true);
      members.push(parent);
      for (const child of this.allNodes(state, true)) {
        if (child.parentId === parentId && child.trashed && !child.trashOrigin) queue.push(child.id);
      }
    }
    return members;
  }

  private normalizeRoots(state: PersistedVfsState, ids: NodeId[]): NodeId[] {
    const unique = [...new Set(ids)];
    for (const id of unique) {
      if (id === this.rootId) throw new VfsError('invalid-operation', 'The virtual volume root cannot be selected.');
      this.requireNode(state, id);
    }
    const selected = new Set(unique);
    return unique.filter((id) => {
      let node = this.requireNode(state, id);
      let parentId = node.parentId;
      while (parentId !== this.rootId) {
        if (selected.has(parentId)) return false;
        node = this.requireNode(state, parentId);
        parentId = node.parentId;
      }
      return true;
    });
  }

  private isDescendantOf(state: PersistedVfsState, possibleDescendantId: NodeId, ancestorId: NodeId): boolean {
    let current = this.requireNode(state, possibleDescendantId);
    const visited = new Set<NodeId>();
    while (current.id !== this.rootId && current.parentId !== this.rootId) {
      if (current.parentId === ancestorId) return true;
      if (visited.has(current.id)) throw new VfsError('incompatible-storage', 'A directory cycle was found in persisted VFS data.');
      visited.add(current.id);
      current = this.requireNode(state, current.parentId);
    }
    return false;
  }

  private copySubtree(state: PersistedVfsState, source: StoredNode, parentId: NodeId, name: string, now: number): StoredNode {
    const copy: StoredNode = {
      ...source,
      id: this.newId(state),
      parentId,
      name,
      createdAt: now,
      modifiedAt: now,
      revision: 1,
      protected: false,
      trashed: false,
      trashOrigin: undefined,
    };
    state.nodes[copy.id] = copy;
    if (source.kind === 'directory') {
      for (const child of this.children(state, source.id)) {
        const childName = this.uniqueName(state, copy.id, child.name, child.kind);
        this.copySubtree(state, child, copy.id, childName, now);
      }
    }
    return copy;
  }
}
