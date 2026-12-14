import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { createRuntime } from '../core/runtime';
import { emptyStory } from '../core/story';
import { chapter3, CollegeFilePicker } from './College';
import { qing, shao } from './story';
import { aeroKeys, editAlbum, insertPhoto, wordId } from './yearbook';

function college() {
  const start = emptyStory('college-review');
  start.finished = true;
  start.revision = 1;
  start.volume.anchor = 'disk';
  start.volume.label = '我的相册';
  const machine = createRuntime(start, chapter3, { sound: () => {}, request: () => {} }, true);
  const render = (app: string) => renderToStaticMarkup(machine.describe(machine.current()).apps.find(a => a.id === app)!.render());
  const picker = () => renderToStaticMarkup(createElement(CollegeFilePicker, { ctx: machine.context(), onClose: () => {} }));
  return { machine, render, picker };
}

describe('Win7 毕业纪念册', () => {
  it('先列出可接入的照片盘，接入后使用原卷标，弹出后仍能接入', ({ onTestFinished }) => {
    // Explorer resolves its toolbar icons relative to the host page.
    vi.stubGlobal('document', { baseURI: 'http://localhost/' });
    onTestFinished(() => { vi.unstubAllGlobals(); });
    const { machine, render } = college();
    const root = () => render('c3.computer');
    expect(root()).toContain('我的相册（未连接），双击接入');
    expect(root()).not.toContain('(E:)');
    machine.context().connectDrive();
    expect(root()).toContain('我的相册 (E:)');
    expect(root()).not.toContain('未连接');
    machine.onDrive();
    expect(root()).toContain('我的相册（未连接）');
    machine.act({ volume: { label: '照片' } });
    expect(root()).toContain('照片盘（未连接），双击接入');
  });

  it('只显示方晴已发来的最新一句，不提前显示待发送回复，也不显示陈默的附件', () => {
    const { machine, picker } = college();
    const first = '六个人都站窗前。', second = '先发小图看构图。我这边网慢。';
    expect(picker()).not.toContain('去年五月');
    machine.act({ message: [
      { thread: qing, from: '方晴', text: first },
      { thread: qing, from: '陈默', text: '[文件] 已传的附件' },
      { thread: shao, from: '老邵', text: '下楼？' },
    ] });
    expect(picker()).toContain(first);
    expect(picker()).not.toMatch(/已传的附件|下楼/);
    machine.act({ message: { thread: qing, from: '方晴', text: second } });
    expect(picker()).toContain(second);
    expect(picker()).not.toContain(first);
  });

  it('本机副本只解锁可读的照片，网络中断时仍禁止传输', () => {
    const { machine, picker } = college();
    expect(picker()).toContain('data-send="photo" disabled');
    machine.act({ set: { [aeroKeys.local]: true } });
    expect(picker()).not.toContain('data-send="photo" disabled');
    expect(picker()).toContain('data-send="sample" disabled');
    machine.onNetwork();
    expect(picker()).toContain('data-send="photo" disabled');
    expect(picker()).toContain('网络已断开');
  });

  it('封面保留六格和寄语，批注指向社团页', () => {
    const { render } = college();
    const cover = render(wordId);
    expect(cover).toContain('封面六格留白');
    expect(cover).toContain('第 3 页');
    expect(cover).toContain('以后常联系');
    expect(cover).toContain('<i></i>'.repeat(6));
  });

  it.each([
    ['inline', 71, true], ['inline', 57, true], ['inline', 56, false], ['above', 56, false],
    ['square', 79, true], ['square', 78, false], ['square', 71, false],
  ] as const)('以实际分页显示排版标记：%s / %i%%', (wrap, size, overflow) => {
    const { machine, render } = college();
    machine.act(insertPhoto('night', 'insert'));
    machine.act(editAlbum({ title: '自拟标题', caption: '活动收尾人员', size, wrap }));
    const page = render(wordId);
    expect(page.includes('自动分页')).toBe(overflow);
    expect(page.includes('第 4 页')).toBe(overflow);
    expect(page.includes('data-overflow')).toBe(overflow);
    const sheets = page.split('<article class="e3-sheet"').slice(1);
    expect(sheets).toHaveLength(overflow ? 2 : 1);
    expect(sheets[0]).toContain('data-word="picture"');
    expect(sheets.at(-1)).toContain('自拟标题');
    expect(sheets.at(-1)).toContain('活动收尾人员');
  });
});
