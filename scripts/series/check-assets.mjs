import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../../',import.meta.url));
const base=resolve(root,'public/assets/series');
const manifest=resolve(root,'assets/series-manifest.json');
async function inventory(dir){
  const out=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const file=join(dir,entry.name);
    if(entry.isDirectory())out.push(...await inventory(file));
    else if(entry.name!=='.DS_Store'){
      assert(entry.isFile(),`Not a regular file: ${file}`);
      out.push(relative(base,file).replaceAll('\\','/'));
    }
  }
  return out.sort();
}
function jpegSize(b){
  assert.equal(b.readUInt16BE(0),0xffd8);
  assert.equal(b.readUInt16BE(b.length-2),0xffd9);
  let p=2;
  while(p+9<b.length && b[p]===255){
    const marker=b[p+1];
    if([0xc0,0xc1,0xc2].includes(marker))return [b.readUInt16BE(p+7),b.readUInt16BE(p+5)];
    const length=b.readUInt16BE(p+2);assert(length>=2);p+=length+2;
  }
  throw Error('Missing JPEG size');
}
const entries=[];
for(const path of await inventory(base)){
  const b=await readFile(join(base,path));assert(b.length>0,path);
  const info={path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};
  if(path.endsWith('.jpg'))info.pixels=jpegSize(b);
  else if(path.endsWith('.png')){
    assert.equal(b.toString('hex',0,8),'89504e470d0a1a0a');info.pixels=[b.readUInt32BE(16),b.readUInt32BE(20)];
  }else if(path.endsWith('.svg'))assert.match(b.toString(),/<svg\b/);
  else if(path.endsWith('.css'))assert.match(b.toString(),/\{[^}]*\}/);
  else throw Error(`Inspect new resource format: ${path}`);
  if(path.startsWith('photos/'))assert.deepEqual(info.pixels,[1600,1200],path);
  if(path.startsWith('shell/'))assert(info.pixels[0]>=1280&&info.pixels[1]>=800,path);
  entries.push(info);
}
for(const p of ['shell/win7.jpg','shell/win8.jpg','shell/win10.jpg','shell/win11.jpg','photos/room.jpg','photos/night.jpg','photos/night-mask.png','photos/original.jpg','photos/flower-market.jpg','sync/sync.css'])assert(entries.some(e=>e.path===p),p);
assert.equal(entries.filter(e=>e.path.startsWith('early/card-')).length,12);
if(process.argv.includes('--snapshot'))await writeFile(manifest,JSON.stringify(entries,null,2)+'\n');
const expected=JSON.parse(await readFile(manifest,'utf8'));
assert.deepEqual(entries.map(x=>x.path),expected.map(x=>x.path),'Series file list differs');
entries.forEach((e,i)=>assert.deepEqual(e,expected[i],`Series asset changed: ${e.path}`));
console.log(`CH2–CH9: ${entries.length} files verified, ${entries.filter(e=>e.pixels).length} image dimensions, ${entries.reduce((n,e)=>n+e.bytes,0)} bytes`);
