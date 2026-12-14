import { readFile, writeFile } from 'node:fs/promises';

// Keep the source manifest intact as provenance. The game only needs to know
// the available frame sizes, not the archive paths of the extracted files.
export async function verifyIconFrames(write = false) {
  const source = new URL('../public/assets/themes/xp/shell-original/manifest.json',import.meta.url);
  const target = new URL('../src/components/xp-icon-frames.json',import.meta.url);
  const frames = {};
  for(const {runtimePath} of JSON.parse(await readFile(source,'utf8')).assets){
    const match = /\/([^/]+)-(16|24|32|48)\.png$/.exec(runtimePath);
    if(match) (frames[match[1]] ??= []).push(Number(match[2]));
  }
  const body = '{\n'+Object.entries(frames).map(([key,sizes])=>`  ${JSON.stringify(key)}: ${JSON.stringify(sizes)}`).join(',\n')+'\n}\n';
  if(write) await writeFile(target,body);
  if(await readFile(target,'utf8')!==body) throw Error('Run node scripts/xp-icon-frames.mjs --write after changing the XP shell frame list.');
}
if(process.argv[2]==='--write')await verifyIconFrames(true);
