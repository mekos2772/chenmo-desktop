import assert from 'node:assert/strict';
import { checkNote } from './check-note.mjs';
import { preview } from './preview-server.mjs';

const eras = {xp:'Windows XP',win7:'Windows 7',win8:'Windows 8.1',win10:'Windows 10',win11:'Windows 11'};

await preview(async (page, base, out) => {
  await page.goto(base);
  const folder = page.locator('.series-folder');
  const note = page.locator('.series-note');
  const rows = folder.getByRole('option');
  const photo = folder.locator('[data-file-id="photo"]');
  const byId = id => folder.locator(`[data-file-id="${id}"]`);
  const button = (within,name) => within.getByRole('button',{name,exact:true});
  const action = name => folder.getByRole('menuitem',{name});
  const menu = async (group,item) => {
    await folder.locator(`[data-menu-button="${group}"]`).first().click();
    await action(item).click();
  };
  const current = () => page.locator('[data-test-state]').evaluate(el=>JSON.parse(el.dataset.testState));
  const status = () => page.locator('.demo__status').innerText();
  const order = () => rows.evaluateAll(items=>items.map(row=>row.dataset.fileId));
  const choose = async era => {
    await button(page,eras[era]).click();
    await page.locator(`main.demo[data-era="${era}"]`).waitFor();
  };
  const checkGeometry = async () => {
    const bad = await rows.evaluateAll(items=>items.filter(row=>{
      const icon = row.querySelector('.series-folder__glyph').getBoundingClientRect();
      const name = row.querySelector('.series-folder__name').getBoundingClientRect();
      return name.width < 1 || (icon.right > name.left+1 && icon.bottom > name.top+1);
    }).map(row=>row.dataset.fileId));
    assert.deepEqual(bad,[],'File names must not overlap their icon');
  };
  for (const era of Object.keys(eras)) {
    await choose(era);
    assert.equal(await rows.count(),5);
    assert.equal(await folder.locator('.folder-direction:enabled').count(),0);
    assert.equal(await folder.getByText(/照片 \(E:\)/).count(),0);
    assert.equal(await note.locator('.series-note__toolbar').count(),era==='win11'?1:0);
    await checkGeometry();
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(image=>image.decode()));});
    await page.screenshot({path:`${out}/${era}-folder-note.png`,fullPage:true});
    const search = folder.getByRole('searchbox');
    await search.fill('候选');
    assert.deepEqual(await order(),['photo']);
    await search.fill('找不到的名称');
    assert.equal(await rows.count(),0);
    await search.press('Escape');
    assert.equal(await rows.count(),5);
    await photo.click();
    await photo.press('Alt+Enter');
    const props = folder.getByRole('dialog',{name:'候选一.jpg 属性'});
    await props.getByText('位置:').waitFor();
    await button(props,'详细信息').click();
    assert.match(await props.innerText(),/1,908,400 字节/);
    assert.match(await props.innerText(),/高考复习\\候选一\.jpg/);
    if (era==='xp') await page.screenshot({path:`${out}/xp-properties-details.png`});
    if (era==='win7') await page.screenshot({path:`${out}/win7-properties-details.png`});
    await button(props,'关闭属性').click();
    if (era==='xp') await menu('view',/^详细信息/);
    await folder.locator('[data-sort="size"]').click();
    const expected=['folder','exam','held','photo','voice'];
    const reversed=['folder',...expected.slice(1).reverse()];
    const ascending=await folder.locator('[data-sort="size"]').innerText().then(text=>text.includes('↑'));
    assert.deepEqual(await order(),ascending ? expected : reversed);
    await folder.locator('[data-sort="size"]').click();
    assert.deepEqual(await order(),ascending ? reversed : expected);
    await folder.locator('[data-sort="date"]').click();
    assert.equal((await order())[1],'held');
    await folder.locator('[data-sort="name"]').click();
    await checkGeometry();
    await byId('held').click({button:'right'});
    assert.equal(await action(/^删除/).isDisabled(),true);
    await page.keyboard.press('Escape');
    await photo.dblclick();
    assert.equal(await status(),'打开 photo');
    assert.equal((await current()).openedCount,Object.keys(eras).indexOf(era)+1);
    if (era==='xp') {
      await menu('file',/^属性/);await button(props,'确定').click();
      await menu('edit',/^复制/);assert.equal(await status(),'复制：photo');
      await menu('tools',/^搜索/);assert.equal(await search.evaluate(e=>e===document.activeElement),true);
      await menu('help',/^关于/);await button(folder.getByRole('dialog'),'确定').click();
    } else if (era==='win7') {
      await menu('organize',/^剪切/);assert.equal(await status(),'剪切：photo');
      await menu('view',/^大图标/);
      await folder.locator('[data-photo-id="night"]').first().waitFor();
      const loaded=await folder.locator('[data-photo-id="night"]').first().evaluate(async el=>{
        if (!el.querySelector('canvas[width],.photo-missing')) await new Promise(resolve=>{
          const observer=new MutationObserver(()=>{
            if(el.querySelector('canvas[width],.photo-missing')) {observer.disconnect();resolve();}
          });
          observer.observe(el,{subtree:true,childList:true,attributes:true});
        });
        return !!el.querySelector('canvas[width]');
      });
      console.log('Photo renderer:',loaded?'real canvas loaded':'asset pending, fallback visible');
      await page.screenshot({path:`${out}/win7-photo-preview.png`});
    } else if (era==='win8' || era==='win10') {
      await button(folder,'查看').click();await button(folder,'列表').click();
      await checkGeometry();
      await button(folder,'主页').click();
      await button(folder,'剪切').click();assert.equal(await status(),'剪切：photo');
      await button(folder,'粘贴').click();assert.equal(await status(),'从游戏内剪贴板粘贴');
      await menu('file',/^属性/);await button(props,'确定').click();
    } else {
      await menu('sort',/^按类型/);
      await button(folder,'复制').click();assert.equal(await status(),'复制：photo');
      const editor = note.getByRole('textbox',{name:'文本编辑区'});
      const before = await editor.inputValue();
      await editor.fill('测试撤销');await button(note,'撤销').click();assert.equal(await editor.inputValue(),before);
      await button(note,'重做').click();assert.equal(await editor.inputValue(),'测试撤销');
      await button(note,'撤销').click();
    }
    console.log(`PASS ${era}: search, properties, filename geometry, sizes, dates, read-only, single double-click callback, era controls`);
  }
  await choose('xp');
  await photo.click({button:'right'});await action(/^属性/).click();
  await button(folder.getByRole('dialog'),'取消').click();
  await photo.click({button:'right'});await action(/^删除/).click();
  const confirm=folder.getByRole('alertdialog',{name:'确认删除'});
  await button(confirm,'否(N)').click();assert.doesNotMatch(await status(),/已确认删除/);
  await photo.press('Delete');await button(confirm,'是(Y)').click();
  assert.equal(await status(),'已确认删除：photo');
  await photo.click({button:'right'});await action(/^格式化/).click();
  await button(folder.getByRole('alertdialog',{name:'格式化'}),'否(N)').click();
  assert.equal(await status(),'已确认删除：photo');
  await page.goto(base+'?compact');
  await photo.locator('[data-test-thumbnail]').waitFor();
  assert.equal(await photo.locator('[data-photo-id]').count(),0);
  assert.equal(await folder.locator('[data-folder-toolbar]').count(),0);
  await photo.click();await byId('exam').click({modifiers:['Control']});
  assert.deepEqual((await current()).selection,['photo','exam']);
  await byId('exam').click({modifiers:['ControlOrMeta']});
  assert.deepEqual((await current()).selection,['photo']);
  await byId('exam').click({modifiers:['ControlOrMeta']});
  await byId('exam').press('Control+c');assert.equal(await status(),'复制：photo, exam');
  await photo.click({button:'right'});await action(/^属性/).click();
  assert.equal(await status(),'外部属性：photo');
  assert.equal(await folder.getByRole('dialog').count(),0);
  await photo.press('Control+a');assert.equal((await current()).selection.length,5);
  await photo.dragTo(byId('folder'));assert.equal(await status(),'拖放：photo → folder');
  await page.goto(base+'?compact&details');
  await photo.waitFor();
  await checkGeometry();
  assert.equal(await photo.locator('[data-test-thumbnail]').count(),0);
  assert.equal(await photo.evaluate(el=>[...el.children].every((child,index,all)=>{
    const rect=child.getBoundingClientRect();
    return rect.width>0 && (!index || rect.left>=all[index-1].getBoundingClientRect().right-1);
  })),true,'CH2 backup grid cells must be distinct and in order');
  assert.equal(await photo.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),4);
  console.log('PASS CH2 custom thumbnail priority and 4-column backup detail grid');
  await page.goto(base+'?bare');
  await choose('win11');await photo.click();
  for(const operation of ['复制','剪切','粘贴'])assert.equal(await button(folder,operation).isDisabled(),true);
  await page.setViewportSize({width:720,height:620});
  await checkGeometry();
  await page.locator('.demo__window').evaluate(el=>{el.style.transform='scale(.72)';});
  await photo.click({button:'right'});
  const panel=folder.getByRole('menu');
  const fits=await panel.evaluate(el=>{
    const rect=el.getBoundingClientRect(),bounds=el.parentElement.getBoundingClientRect();
    return rect.top>=bounds.top-1 && rect.left>=bounds.left-1 && rect.bottom<=bounds.bottom+1 && rect.right<=bounds.right+1;
  });
  assert.equal(fits,true);
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1440,height:900});
  console.log('PASS delete cancel/confirm, format cancel, controlled compact pane, custom properties, multi-select, drag/drop, missing handlers, narrow scaled menu');
  await checkNote(page,base,out);
});
