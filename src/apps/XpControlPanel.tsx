import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { ComputerSnapshot } from '../engine/computerTypes';
import { XpIcon } from '../components/XpIcons';
import type { XpIconName } from '../components/XpIcons';
import '../themes/xp/desktop-settings.css';

type PanelItem = {
  appId: string;
  name: string;
  icon: XpIconName;
  category: string;
  categoryId: string;
  task: string;
  description: string;
};

const PANEL_ITEMS: PanelItem[] = [
  { appId: 'display-properties', name: '显示', icon: 'computer', category: '外观和主题', categoryId: 'appearance', task: '更改桌面背景', description: '更改桌面背景和桌面图标的显示方式。' },
  { appId: 'network-connections', name: '网络连接', icon: 'network', category: '网络和 Internet 连接', categoryId: 'network', task: '查看网络连接', description: '查看本地连接并连接到 Internet。' },
  { appId: 'volume-control', name: '声音和音频设备', icon: 'tray-volume', category: '声音、语音和音频设备', categoryId: 'sound', task: '调整系统音量', description: '调整播放音量或将声音静音。' },
  { appId: 'system-properties', name: '系统', icon: 'properties', category: '性能和维护', categoryId: 'system', task: '查看有关此计算机的信息', description: '查看 Windows 版本和计算机的基本信息。' },
  { appId: 'date-time', name: '日期和时间', icon: 'control-panel', category: '日期、时间、语言和区域设置', categoryId: 'date-time', task: '更改日期和时间', description: '调整任务栏时钟显示的日期和时间。' },
];

function PanelIcon({ item, size }: { item: PanelItem; size: number }) {
  const resource = ({ 'display-properties': 'display', 'date-time': 'date-time', 'system-properties': 'system' } as Record<string, string>)[item.appId];
  return resource ? <img className="xp-icon" src={new URL('assets/themes/xp/system-original/' + resource + '-' + size + '.png', document.baseURI).toString()} width={size} height={size} alt="" aria-hidden="true" draggable={false} /> : <XpIcon name={item.icon} size={size} />;
}

export function ControlPanel({ onOpen }: { onOpen: (appId: string) => void }) {
  const [view, setView] = useState<'category' | 'classic'>('category');
  const [category, setCategory] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState<'file' | 'view' | null>(null);
  const activeCategory = PANEL_ITEMS.find(item => item.categoryId === category);
  const selectedItem = PANEL_ITEMS.find(item => item.appId === selected);
  const changeView = (next: 'category' | 'classic') => { setView(next); setCategory(null); setSelected(null); setMenu(null); };
  const openSelected = () => { if (selectedItem) onOpen(selectedItem.appId); setMenu(null); };

  return <div className={'xp-control-panel ' + view + '-view'} onClick={() => setMenu(null)} onKeyDown={event => {
    if (event.key === 'Escape' && menu) { event.preventDefault(); event.stopPropagation(); setMenu(null); }
    else if (event.altKey && event.key === 'ArrowLeft' && category) { event.preventDefault(); event.stopPropagation(); setCategory(null); }
  }}>
    <div className="app-menu-bar explorer-menubar" onClick={event => event.stopPropagation()}>
      <button aria-haspopup="menu" aria-expanded={menu === 'file'} onClick={() => setMenu(menu === 'file' ? null : 'file')}>文件(F)</button>
      <button disabled>编辑(E)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'view'} onClick={() => setMenu(menu === 'view' ? null : 'view')}>查看(V)</button>
      <button disabled>收藏(A)</button><button disabled>工具(T)</button><button disabled>帮助(H)</button>
      <span className="xp-throbber" aria-hidden="true"><XpIcon name="xp-flag" size={16} /></span>
      {menu === 'file' && <div className="app-menu-dropdown" role="menu" aria-label="文件"><button disabled={!selectedItem} onClick={openSelected}>打开(O)</button></div>}
      {menu === 'view' && <div className="app-menu-dropdown xp-panel-view-menu" role="menu" aria-label="查看">
        <button onClick={() => changeView('category')}>{view === 'category' ? '● ' : '　'}分类视图</button>
        <button onClick={() => changeView('classic')}>{view === 'classic' ? '● ' : '　'}经典视图</button>
      </div>}
    </div>
    <div className="xp-panel-toolbar">
      <button disabled={!category} onClick={() => { setCategory(null); setSelected(null); }}><XpIcon name="nav-back" size={24} /><span>后退</span></button>
      <span className="xp-panel-tool-divider" />
      <button onClick={() => changeView(view === 'category' ? 'classic' : 'category')}><XpIcon name="control-panel" size={24} /><span>{view === 'category' ? '经典视图' : '分类视图'}</span></button>
    </div>
    <div className="xp-panel-address"><span>地址(D)</span><div><XpIcon name="control-panel" size={16} /><span>控制面板{activeCategory ? '\\' + activeCategory.category : ''}</span></div></div>
    <div className="xp-panel-body">
      <aside className="xp-panel-sidebar" aria-label="控制面板任务">
        <section><h3>控制面板</h3><div>
          {category && <button onClick={() => { setCategory(null); setSelected(null); }}><XpIcon name="control-panel" size={16} />控制面板主页</button>}
          <button onClick={() => changeView(view === 'category' ? 'classic' : 'category')}><XpIcon name="control-panel" size={16} />切换到{view === 'category' ? '经典' : '分类'}视图</button>
        </div></section>
        <section><h3>另请参阅</h3><div>
          <button onClick={() => onOpen('system-properties')}><XpIcon name="computer" size={16} />系统信息</button>
          <button onClick={() => onOpen('network-connections')}><XpIcon name="network" size={16} />网络连接</button>
        </div></section>
        {selectedItem && <section><h3>详细信息</h3><div className="xp-panel-detail"><strong>{selectedItem.name}</strong><p>{selectedItem.description}</p></div></section>}
      </aside>
      {view === 'classic' ? <div className="xp-panel-classic" aria-label="控制面板项目">
        {PANEL_ITEMS.map(item => <button key={item.appId} className={selected === item.appId ? 'selected' : ''} onClick={() => setSelected(item.appId)} onDoubleClick={() => onOpen(item.appId)} onKeyDown={event => {
          if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); onOpen(item.appId); }
        }}><PanelIcon item={item} size={32} /><span>{item.name}</span></button>)}
      </div> : <div className="xp-panel-categories">
        <h2>{activeCategory ? activeCategory.category : '选择一个类别'}</h2>
        {activeCategory ? <>
          <h3>选择一个任务…</h3>
          <button className="xp-panel-task" onClick={() => onOpen(activeCategory.appId)}><span aria-hidden="true">›</span>{activeCategory.task}</button>
          {activeCategory.appId === 'display-properties' && <button className="xp-panel-task" onClick={() => onOpen(activeCategory.appId)}><span aria-hidden="true">›</span>显示或隐藏桌面图标</button>}
          <h3 className="xp-panel-pick-item">或选择一个控制面板图标</h3>
          <button className="xp-panel-category-item" onClick={() => onOpen(activeCategory.appId)}><PanelIcon item={activeCategory} size={32} /><span>{activeCategory.name}</span></button>
        </> : <div className="xp-panel-category-grid">{PANEL_ITEMS.map(item => <button key={item.categoryId} onClick={() => { setCategory(item.categoryId); setSelected(item.appId); }}><PanelIcon item={item} size={48} /><span>{item.category}</span></button>)}</div>}
      </div>}
    </div>
    <footer className="xp-panel-status"><span>{view === 'classic' ? PANEL_ITEMS.length + ' 个对象' : activeCategory?.name ?? '控制面板'}</span><span><XpIcon name="control-panel" size={16} />我的电脑</span></footer>
  </div>;
}

type DisplaySettings = ComputerSnapshot['display'];
type DisplayDraft = Pick<DisplaySettings, 'background' | 'showDesktopIcons'>;
type DisplayTab = 'desktop' | 'appearance' | 'settings';
const BACKGROUNDS: { value: DisplaySettings['background']; label: string }[] = [
  { value: 'blue', label: '(无)' },
  { value: 'bliss', label: 'Bliss' },
  { value: 'teal', label: '青绿' },
];
const ENABLED_TABS: { id: DisplayTab; label: string }[] = [
  { id: 'desktop', label: '桌面' }, { id: 'appearance', label: '外观' }, { id: 'settings', label: '设置' },
];

function DesktopPreview({ draft, resolution = false }: { draft: DisplayDraft; resolution?: boolean }) {
  return <div className="xp-display-monitor" aria-label={'桌面预览：' + BACKGROUNDS.find(item => item.value === draft.background)?.label + (draft.showDesktopIcons ? '，显示桌面图标' : '，隐藏桌面图标')} role="img">
    <img className="xp-display-monitor-frame" src={new URL('assets/themes/xp/system-original/display-monitor-frame.png', document.baseURI).toString()} alt="" aria-hidden="true" draggable={false} />
    <div className={'xp-display-screen preview-' + draft.background}>
      {draft.showDesktopIcons && <div className="xp-preview-icons"><XpIcon name="computer" size={12} /><XpIcon name="documents" size={12} /><XpIcon name="recycle" size={12} /></div>}
      {resolution && <span className="xp-preview-resolution">1</span>}
      <div className="xp-preview-taskbar" aria-hidden="true"><img src={new URL('assets/themes/xp/system-original/display-preview-taskbar.png', document.baseURI).toString()} alt="" draggable={false} /></div>
    </div>
  </div>;
}

export function DisplayProperties({ settings, onApply, onClose }: {
  settings: ComputerSnapshot['display'];
  onApply: (patch: Partial<ComputerSnapshot['display']>) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [tab, setTab] = useState<DisplayTab>('desktop');
  const [draft, setDraft] = useState<DisplayDraft>(() => ({ background: settings.background, showDesktopIcons: settings.showDesktopIcons }));
  const dirty = draft.background !== settings.background || draft.showDesktopIcons !== settings.showDesktopIcons;
  const apply = () => {
    const patch: Partial<DisplaySettings> = {};
    if (draft.background !== settings.background) patch.background = draft.background;
    if (draft.showDesktopIcons !== settings.showDesktopIcons) patch.showDesktopIcons = draft.showDesktopIcons;
    if (Object.keys(patch).length) onApply(patch);
  };
  const tabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const index = ENABLED_TABS.findIndex(item => item.id === tab);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? ENABLED_TABS.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + ENABLED_TABS.length) % ENABLED_TABS.length;
    setTab(ENABLED_TABS[next].id);
    document.getElementById(id + '-' + ENABLED_TABS[next].id)?.focus();
  };

  return <div className="xp-display-properties">
    <div className="xp-display-tabs" role="tablist" aria-label="显示属性">
      <button role="tab" aria-selected={false} disabled title="未安装其他主题">主题</button>
      {ENABLED_TABS.map((item, index) => <span key={item.id} className="xp-display-tab-wrap">
        {index === 1 && <button role="tab" aria-selected={false} disabled title="屏幕保护程序由系统管理">屏幕保护程序</button>}
        <button id={id + '-' + item.id} role="tab" aria-selected={tab === item.id} aria-controls={id + '-panel'} tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)} onKeyDown={tabKeyDown}>{item.label}</button>
      </span>)}
    </div>
    <div id={id + '-panel'} className="xp-display-tab-panel" role="tabpanel" aria-labelledby={id + '-' + tab}>
      {tab === 'desktop' && <>
        <DesktopPreview draft={draft} />
        <div className="xp-background-choices"><div className="xp-background-list"><label htmlFor={id + '-background'}>背景(B):</label><select id={id + '-background'} size={4} value={draft.background} onChange={event => setDraft({ ...draft, background: event.target.value as DisplaySettings['background'] })}>{BACKGROUNDS.map(background => <option key={background.value} value={background.value}>{background.label}</option>)}</select></div>
          <div className="xp-background-options"><button className="xp-button" disabled title="没有可用的其他背景">浏览(B)…</button><label htmlFor={id + '-position'}>位置(P):</label><select id={id + '-position'} value="stretch" disabled><option value="stretch">拉伸</option></select><label htmlFor={id + '-color'}>颜色(C):</label><button id={id + '-color'} className={'xp-display-color color-' + draft.background} disabled aria-label="桌面颜色" title="使用选定背景的颜色"><span />▾</button></div>
        </div>
        <fieldset className="xp-desktop-icon-option"><legend>桌面图标</legend><label><input type="checkbox" checked={draft.showDesktopIcons} onChange={event => setDraft({ ...draft, showDesktopIcons: event.target.checked })} />显示桌面图标(D)</label></fieldset>
      </>}
      {tab === 'appearance' && <>
        <div className="xp-appearance-preview"><div className="xp-appearance-inactive"><header>非活动窗口</header><div /></div><div className="xp-appearance-active"><header>活动窗口<span aria-hidden="true" /></header><div>窗口文字<button className="xp-button" disabled>确定</button></div></div><span className="xp-appearance-selected">选定的项目</span></div>
        <label className="xp-display-setting-label">窗口和按钮(W):<select disabled value="xp"><option value="xp">Windows XP 样式</option></select></label>
        <label className="xp-display-setting-label">色彩方案(C):<select disabled value="blue"><option value="blue">默认(蓝)</option></select></label>
        <label className="xp-display-setting-label">字体大小(F):<select disabled value="normal"><option value="normal">正常</option></select></label>
        <div className="xp-display-secondary-buttons"><button className="xp-button" disabled>效果(E)…</button><button className="xp-button" disabled>高级(D)…</button></div><p className="xp-display-unavailable">没有安装其他窗口样式和配色方案。</p>
      </>}
      {tab === 'settings' && <>
        <DesktopPreview draft={draft} resolution />
        <p className="xp-display-adapter">显示:<br />即插即用监视器 在 默认监视器上</p>
        <div className="xp-display-hardware-settings"><fieldset><legend>屏幕分辨率(S)</legend><input aria-label="屏幕分辨率" type="range" min="0" max="4" value="2" disabled /><div><span>少</span><span>多</span></div><p>1024 × 768 像素</p></fieldset><fieldset><legend>颜色质量(C)</legend><select disabled aria-label="颜色质量" value="32"><option value="32">最高(32 位)</option></select><div className="xp-display-color-spectrum" /></fieldset></div>
        <div className="xp-display-secondary-buttons"><button className="xp-button" disabled>疑难解答(T)…</button><button className="xp-button" disabled>高级(V)…</button></div><p className="xp-display-unavailable">当前显示适配器使用固定分辨率和颜色质量。</p>
      </>}
    </div>
    <footer className="xp-display-actions"><button className="xp-button" onClick={() => { apply(); onClose(); }}>确定</button><button className="xp-button" onClick={onClose}>取消</button><button className="xp-button" disabled={!dirty} onClick={apply}>应用(A)</button></footer>
  </div>;
}
