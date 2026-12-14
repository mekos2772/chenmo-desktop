import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyIconFrames } from './xp-icon-frames.mjs';

const root = await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const base = await realpath(path.join(root, 'public/assets'));
const runtimeOnly = process.argv.includes('--runtime-only');
const files = new Map();
const sourceFiles = new Set();
const runtimeFiles = new Set();
const seenIds = new Set();
const failures = [];
const collections = [];
const legacyCollections = [];
let checkedIndividual = 0;
let checkedCollectionFiles = 0;
let missing = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function inside(directory, target) {
  return target.startsWith(directory + path.sep);
}

function localPath(directory, relative) {
  assert(typeof relative === 'string' && relative.length > 0, 'missing file path');
  assert(!path.isAbsolute(relative) && !relative.includes('\\') && !relative.includes('\0'), 'expected a relative local path');
  const target = path.resolve(directory, relative);
  assert(inside(directory, target), `path outside ${path.relative(root, directory) || 'workspace'}`);
  return target;
}

async function fileInfo(target) {
  if (!files.has(target)) {
    files.set(target, (async () => {
      const actualPath = await realpath(target);
      assert(inside(root, actualPath), 'file resolves outside workspace');
      const info = await stat(actualPath);
      assert(info.isFile() && info.size > 0, 'file is empty or not a regular file');
      const data = await readFile(actualPath);
      return { data, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex'), actualPath };
    })());
  }
  return files.get(target);
}

function validHash(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

async function jsonFile(relative) {
  const info = await fileInfo(localPath(root, relative));
  return { info, document: JSON.parse(info.data.toString('utf8')) };
}

function entries(document) {
  const rows = document.assets ?? document.files;
  assert(Array.isArray(rows) && rows.length > 0, 'source manifest has no assets/files array');
  return rows;
}

// Existing source manifests use three path conventions. All provided aliases must agree.
function runtimePath(record) {
  const aliases = [];
  if (record.runtimePath !== undefined) aliases.push(record.runtimePath);
  for (const key of ['output', 'path']) {
    if (record[key] === undefined) continue;
    assert(typeof record[key] === 'string' && record[key].startsWith('public/assets/'), `${key} must start with public/assets/`);
    aliases.push(record[key].slice('public/assets/'.length));
  }
  for (const key of ['runtimeUrl', 'url']) {
    if (record[key] === undefined) continue;
    assert(typeof record[key] === 'string' && record[key].startsWith('/assets/'), `${key} must start with /assets/`);
    aliases.push(record[key].slice('/assets/'.length));
  }
  assert(aliases.length > 0 && aliases.every(value => value === aliases[0]), 'runtime path aliases are missing or disagree');
  const target = localPath(base, aliases[0]);
  assert(path.relative(base, target).split(path.sep).join('/') === aliases[0], 'runtime path must be canonical');
  return aliases[0];
}

function sourceReference(record, document) {
  const source = document.sources?.[record.source];
  const sourcePath = record.sourcePath ?? record.sourceFile ?? source?.path;
  const sha256 = record.sourceSha256 ?? source?.sha256;
  assert(typeof sourcePath === 'string' && validHash(sha256), 'missing source path or source SHA-256');
  if (record.sourcePath && record.sourceFile) assert(record.sourcePath === record.sourceFile, 'source path aliases disagree');
  if (source) {
    assert(sourcePath === source.path && sha256 === source.sha256, 'source reference disagrees with source table');
  }
  return { path: sourcePath, sha256, bytes: record.sourceBytes ?? source?.bytes };
}

async function verifySource(reference) {
  assert(validHash(reference.sha256), 'invalid source SHA-256');
  const target = localPath(root, reference.path);
  let info;
  try {
    info = await fileInfo(target);
  } catch (error) {
    if (runtimeOnly && error.code === 'ENOENT') return;
    throw error;
  }
  assert(info.sha256 === reference.sha256, `source SHA-256 mismatch: ${reference.path}`);
  if (reference.bytes !== undefined) {
    assert(positiveInteger(reference.bytes) && info.bytes === reference.bytes, `source byte length mismatch: ${reference.path}`);
  }
  sourceFiles.add(target);
}

async function verifySourceTable(document) {
  for (const source of Object.values(document.sources ?? {})) {
    await verifySource(source);
    if (source.container) await verifySource(source.container);
  }
  if (document.installerPath) {
    await verifySource({ path: document.installerPath, sha256: document.installerSha256 });
  }
  for (const source of document.sourceFiles ?? []) {
    await verifySource({ path: source.sourcePath ?? source.sourceFile, sha256: source.sourceSha256, bytes: source.bytes });
  }
}

function checkFormat(data, record, format) {
  if (format === 'png') {
    assert(data.length >= 33 && data.readUInt32BE(0) === 0x89504e47 && data.readUInt32BE(4) === 0x0d0a1a0a && data.readUInt32BE(8) === 13 && data.toString('ascii', 12, 16) === 'IHDR', 'invalid PNG header');
    assert(positiveInteger(record.width) && positiveInteger(record.height), 'missing PNG dimensions in source manifest');
    assert(data.readUInt32BE(16) === record.width && data.readUInt32BE(20) === record.height, `PNG dimensions mismatch (expected ${record.width}x${record.height})`);
  } else if (format === 'sfnt') {
    assert(data.length >= 12 && (data.readUInt32BE(0) === 0x00010000 || ['OTTO', 'true'].includes(data.toString('ascii', 0, 4))), 'invalid SFNT font header');
  } else {
    throw new Error(`unsupported collection runtime format: ${format}`);
  }
}

async function directoryFiles(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await directoryFiles(target));
    else {
      assert(entry.isFile(), `collection contains a symlink or non-file: ${path.relative(base, target)}`);
      result.push(target);
    }
  }
  return result;
}

async function verifyCollection(collection) {
  const directory = localPath(base, collection.runtimePath);
  const actualDirectory = await realpath(directory);
  assert(inside(base, actualDirectory), 'collection directory resolves outside runtime assets');
  const { document, info } = await jsonFile(collection.sourceManifest);
  const records = entries(document);
  const allowed = new Set();
  const supplemental = new Map();
  const ids = new Set();
  const paths = new Set();
  let byteTotal = 0;
  let verified = 0;

  // Supplement sealed manifests that predate byte lengths without changing their reviewed hash.
  if (collection.runtimeMetadata) {
    const { document: metadata } = await jsonFile(collection.runtimeMetadata);
    assert(metadata.sealedManifestPath === collection.sourceManifest && metadata.sealedManifestSha256 === info.sha256, 'runtime metadata does not match the sealed source manifest');
    assert(metadata.runtimeRoot === 'public/assets', 'unexpected supplemental runtime root');
    for (const record of entries(metadata)) {
      const relative = runtimePath(record);
      assert(!supplemental.has(relative), `duplicate supplemental runtime path: ${relative}`);
      supplemental.set(relative, record);
    }
    await verifySourceTable(metadata);
    assert(supplemental.size === records.length, 'runtime metadata and source manifest entry counts differ');
  }

  await verifySourceTable(document);
  if (collection.sourceDocumentation) await fileInfo(localPath(root, collection.sourceDocumentation));

  for (const record of records) {
    const label = record.runtimePath ?? record.output ?? record.path ?? record.id ?? 'unnamed entry';
    try {
      const relative = runtimePath(record);
      const target = localPath(base, relative);
      assert(inside(directory, target), 'entry points outside its collection directory');
      assert(!paths.has(relative) && !runtimeFiles.has(relative), 'duplicate runtime path in original collections');
      paths.add(relative);
      runtimeFiles.add(relative);
      allowed.add(target);
      if (record.id !== undefined) {
        assert(typeof record.id === 'string' && record.id.length > 0 && !ids.has(record.id), 'invalid or duplicate collection entry ID');
        ids.add(record.id);
      }
      assert(validHash(record.sha256), 'missing or invalid runtime SHA-256');
      assert(record.derivation && (typeof record.derivation !== 'object' || Object.keys(record.derivation).length > 0), 'missing source derivation record');
      const source = sourceReference(record, document);
      await verifySource(source);
      let bytes = record.bytes;
      if (collection.runtimeMetadata) {
        const extra = supplemental.get(relative);
        assert(extra, 'entry is missing from runtime metadata');
        for (const key of ['sha256', 'width', 'height', 'id']) {
          assert(extra[key] === record[key], `runtime metadata ${key} disagrees with source manifest`);
        }
        const extraSource = sourceReference(extra, {});
        assert(extraSource.path === source.path && extraSource.sha256 === source.sha256, 'runtime metadata source disagrees with source manifest');
        if (bytes !== undefined) assert(bytes === extra.bytes, 'runtime metadata byte length disagrees with source manifest');
        bytes = extra.bytes;
      }
      assert(positiveInteger(bytes), 'missing runtime byte length metadata');
      const runtime = await fileInfo(target);
      assert(inside(actualDirectory, runtime.actualPath), 'runtime file resolves outside its collection');
      assert(runtime.bytes === bytes, `runtime byte length mismatch (expected ${bytes}, found ${runtime.bytes})`);
      assert(runtime.sha256 === record.sha256, 'runtime SHA-256 mismatch');
      const extension = collection.runtimeFormat === 'png' ? '.png' : '.ttf';
      assert(path.extname(relative) === extension, `unexpected runtime extension: ${relative}`);
      checkFormat(runtime.data, record, collection.runtimeFormat);
      byteTotal += runtime.bytes;
      checkedCollectionFiles++;
      verified++;
    } catch (error) {
      failures.push(`${collection.id} / ${label}: ${error.message}`);
    }
  }

  // Only explicitly registered manifests may sit beside runtime files.
  for (const relative of [collection.sourceManifest, collection.runtimeMetadata]) {
    if (relative) {
      const target = localPath(root, relative);
      if (inside(directory, target)) allowed.add(target);
    }
  }
  for (const target of await directoryFiles(directory)) {
    if (!allowed.has(target)) failures.push(`${collection.id}: unregistered runtime file ${path.relative(base, target)}`);
  }
  collections.push({
    id: collection.id,
    sourceManifest: collection.sourceManifest,
    sourceManifestSha256: info.sha256,
    ...(collection.runtimeMetadata ? { runtimeMetadata: collection.runtimeMetadata } : {}),
    declaredFiles: records.length,
    checkedFiles: verified,
    checkedBytes: byteTotal,
    dimensionsChecked: collection.runtimeFormat === 'png' ? verified : 0,
  });
}

await verifyIconFrames();
const { document: manifest } = await jsonFile('assets/manifest.json');
assert(manifest.schemaVersion === 1 && manifest.pathBase === 'public/assets/' && Array.isArray(manifest.assets), 'unsupported asset registry schema');
for (const asset of manifest.assets) {
  try {
    assert(typeof asset.id === 'string' && asset.id.length > 0 && !seenIds.has(asset.id), 'missing or duplicate ID');
    seenIds.add(asset.id);
    if (asset.kind === 'reference') continue;
    if (asset.status === 'missing') {
      missing++;
      continue;
    }
    if (asset.kind === 'collection') {
      if (asset.verification === 'legacy-compatibility') legacyCollections.push(asset.id);
      else if (runtimeOnly && asset.id === 'theme.xp.fonts.original') continue;
      else {
        assert(asset.verification === 'source-manifest' && asset.sourceManifest, 'collection lacks explicit source-manifest or legacy-compatibility verification');
        await verifyCollection(asset);
      }
      continue;
    }
    const info = await fileInfo(localPath(base, asset.runtimePath));
    assert(inside(base, info.actualPath), 'runtime file resolves outside runtime assets');
    if (asset.sha256) assert(validHash(asset.sha256) && info.sha256 === asset.sha256, 'SHA-256 mismatch');
    if (asset.bytes !== undefined) assert(info.bytes === asset.bytes, 'byte length mismatch');
    checkedIndividual++;
  } catch (error) {
    failures.push(`${asset.id ?? 'unnamed asset'}: ${error.code === 'ENOENT' ? 'declared runtime/source file or manifest is missing' : error.message}`);
  }
}

console.log(JSON.stringify({
  checkedAvailable: checkedIndividual + checkedCollectionFiles,
  checkedIndividual,
  checkedCollectionFiles,
  checkedCollections: collections.length,
  verifiedSourceFiles: sourceFiles.size,
  declaredMissing: missing,
  legacyCollections,
  collections,
  failures,
}, null, 2));
if (failures.length) process.exitCode = 1;
