import { expect, it } from 'vitest';
import { Cadence, replyTimings } from './cadence';
import { cameraScene } from './cameraScene';
import { emptyCamera } from '../../engine/ooVideo';
import { classifyTransfer } from './transfers';

it('disregards a single insertion and honors a pause, a deletion, then a fresh rhythm', () => {
  const run = new Cadence(); run.edit(15);
  expect(run.sample(995).tap).toBeUndefined();
  run.edit(1500); run.edit(1630); run.edit(1950);
  expect(run.sample(2809).tap).toBeUndefined();
  expect(run.sample(2810)).toMatchObject({tap:0,gaps:[150,300]});
  expect(run.sample(2960).tap).toBe(1); expect(run.sample(3260).tap).toBe(2);
  expect(run.sample(3340).depth).toBe(1); expect(run.sample(4110).depth).toBe(0);
  run.edit(4510); run.edit(4920);
  expect(run.sample(5780).gaps).toEqual([400]);
  expect(replyTimings([150,300]).slice(0,2)).toEqual([150,450]);
  expect(replyTimings([600,600,600]).at(-1)).toBeLessThan(1500);
});

it('looks down with you before the smile and only after you stop afterwards', () => {
  const camera = {...emptyCamera,mode:'call' as const};
  expect(cameraScene(camera,4000,7,false).self).toBe('down');
  expect(cameraScene(camera,14300,0,false).remote).toBe('return');
  const smiling={...camera,phase:'smile' as const};
  expect(cameraScene(smiling,1000,7,false).self).toBe('smile');
  expect(cameraScene(smiling,2200,0,false,1)).toMatchObject({self:'delayed',frame:11});
});

it('does not authenticate an edited wave by name or use the production master as a fallback', async () => {
  expect((await classifyTransfer(new Blob(['modified']), 'audio/wav')).kind).toBe('other-wave');
});
