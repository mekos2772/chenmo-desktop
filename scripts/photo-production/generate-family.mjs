import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const source='assets/source/photos/family-photo-2008-source.png';
const promptFile='assets/source/photos/family-photo-2008-compact.prompt.txt';
const reference='assets/source/photos/family-photo-2008-compact-reference.png';
// Credentials stay in memory; never log headers or remote error bodies.
try {
 try { await stat(source); console.log(JSON.stringify({status:'already-exists',source})); process.exit(0); } catch(error) { if(error.code!=='ENOENT') throw error; }
 const raw=await readFile('生图api/shengtu.rtf','utf8');
 const candidates=(raw.match(/[A-Za-z0-9._~+\/-]{40,}/g)??[]).filter(value=>!value.toLowerCase().includes('http'));
 const key=candidates.sort((a,b)=>b.length-a.length)[0];
 if(!key){console.log(JSON.stringify({status:'credential-unavailable'}));process.exit(2);}
 const prompt=await readFile(promptFile,'utf8');
 const form=new FormData();form.append('model','gpt-image-2.6-sunburst');form.append('prompt',prompt);form.append('size','1024x1024');form.append('n','1');form.append('quality','medium');form.append('output_format','png');
 form.append('image',new Blob([await readFile(reference)],{type:'image/png'}),'family-reference.png');
 const response=await fetch('https://api-zhilian.mikuoi.com/v1/images/edits',{method:'POST',headers:{Authorization:'Bearer '+key},body:form,signal:AbortSignal.timeout(150000)});
 if(!response.ok){console.log(JSON.stringify({status:'request-failed',http:response.status,bytes:0}));process.exit(4);}
 const entry=(await response.json()).data?.[0];
 let bytes;
 if(entry?.b64_json)bytes=Buffer.from(entry.b64_json,'base64');
 else if(entry?.url){const download=await fetch(entry.url,{signal:AbortSignal.timeout(60000)});if(!download.ok)throw new Error('download-failed');bytes=Buffer.from(await download.arrayBuffer());}
 if(!bytes?.length)throw new Error('missing-image');
 await writeFile(source,bytes,{flag:'wx'});
 console.log(JSON.stringify({status:'candidate-created',source,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}));
} catch(error){console.log(JSON.stringify({status:'failed',reason:error?.name==='TimeoutError'?'timeout':'generation-or-file-error'}));process.exitCode=5;}
