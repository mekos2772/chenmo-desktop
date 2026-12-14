import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {resampleAtSpeed,reversePcm} from '../../src/engine/audioEngine';
import {locateCough} from '../../src/chapters/ch01/audition';

it.each([['practice',6.06],['unknown',2.26]] as const)('recognises the actual %s cough, cuts and half speed but rejects reversal', (name,start)=>{
  const bytes=readFileSync(`public/assets/chapters/ch01/audio/${name}.wav`);
  const samples=Float32Array.from(new Int16Array(bytes.buffer,bytes.byteOffset+44,(bytes.length-44)/2),x=>x/32768);
  expect(locateCough(samples,24000)?.start).toBeCloseTo(start,2);
  const cut=samples.slice((start-.2)*24000,(start+1)*24000);
  expect(locateCough(resampleAtSpeed(cut,.5),24000)?.start).toBeCloseTo(.4,2);
  expect(locateCough(reversePcm(samples),24000)).toBeUndefined();
  expect(locateCough(samples.slice(0,24000),24000)).toBeUndefined();
});
