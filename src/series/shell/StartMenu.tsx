import { useState } from 'react';
import { XpIcon } from '../../components/XpIcons';
import type { AppSpec, Context, Icon } from '../core/types';
import { IconImage } from './IconImage';

interface Props {
  apps: AppSpec[]; ctx: Context; search: boolean;
  open: (id: string) => void; power: () => void;
}

export function StartMenu({ apps, ctx, search, open, power }: Props) {
  const { era } = ctx;
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState('');
  const [powerMenu, setPowerMenu] = useState(false);
  const [library, setLibrary] = useState('');
  const classic = era === 'xp' || era === 'win7';
  const categories: { icon: Icon; name: string; types: Icon[] }[] = [
    { icon: 'folder', name: era === 'xp' ? '我的文档' : '文档', types: ['folder','note','file','book','table'] },
    { icon: 'photos', name: era === 'xp' ? '我的图片' : '图片', types: ['photos'] },
    { icon: 'music', name: era === 'xp' ? '我的音乐' : '音乐', types: ['music'] },
    { icon: 'computer', name: era === 'xp' ? '我的电脑' : '计算机', types: ['computer'] },
    { icon: 'settings', name: '控制面板', types: ['settings'] },
    { icon: 'update', name: 'Windows Update', types: ['update'] },
  ];
  const category = categories.find(c => c.name === library);
  const filtered = apps.filter(a => (!category || category.types.includes(a.icon)) && `${a.title} ${a.label ?? ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  if (all) filtered.sort((a, b) => (a.label ?? a.title).localeCompare(b.label ?? b.title, 'zh-CN'));
  const programs = classic ? filtered.filter(a => !['computer','settings','update','bin'].includes(a.icon)) : filtered;
  const results = query.trim() || all || category ? filtered : programs.slice(0, era === 'win11' ? 12 : 7);
  const recent = [...new Set(ctx.state.events.filter(e => e.type === 'window.open').reverse().map(e => e.target))]
    .map(id => apps.find(a => a.id === id)).filter((a): a is AppSpec => !!a).slice(0, 4);
  function entry(app: AppSpec, size: number, compact = false) {
    return <button type="button" key={app.id} data-start-id={app.id} className={`series-menu-app${compact ? ' is-compact' : ''}`} title={app.title} onClick={() => open(app.id)}>
      <IconImage icon={app.icon} size={size}/><span>{app.label ?? app.title}</span>
    </button>;
  }
  const input = <input type="search" className="start-search" aria-label="搜索应用" value={query} autoFocus={search || era === 'win7'}
    onChange={e => setQuery(e.currentTarget.value)} placeholder={era === 'win7' ? '搜索程序和文件' : '搜索应用、设置和文档'}
    onKeyDown={e => { if (e.key === 'Enter' && results[0] && !e.nativeEvent.isComposing) open(results[0].id); }}/>;
  const avatar = <span className="start-avatar"><img alt="" width="40" height="40" src="/assets/themes/xp/user-chenmo.png"/></span>;
  const noMatches = !results.length && query && <p className="series-no-results">没有与搜索条件匹配的项目。</p>;
  const modernPower = <div className="series-power-menu">
    <button aria-label="电源" title="电源" onClick={() => setPowerMenu(!powerMenu)} aria-expanded={powerMenu}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M10 1v9M6 4a7.5 7.5 0 1 0 8 0"/></svg>
    </button>
    {powerMenu && <button data-shell-power onClick={power}>关机</button>}
  </div>;

  return <div className="series-start-menu" role="dialog" aria-label="开始菜单">
    {classic && <>
      <header className="start-user">{avatar}<strong>陈默</strong></header>
      <div className="start-classic-columns">
        <section className="start-programs">
          {category && <strong className="menu-section-title">{category.name}</strong>}
          <div className="series-program-list">{results.map(a => entry(a, all ? 19 : 32, true))}{noMatches}</div>
          <button className="start-all-apps" aria-expanded={all} onClick={() => { setQuery(''); setAll(!all && !category); setLibrary(''); }}>
            {all || category ? '◀　返回' : '所有程序'}{!all && !category && <span aria-hidden="true">▶</span>}
          </button>
          {era === 'win7' && input}
        </section>
        <section className="start-places">
          {era === 'win7' && <strong>陈默</strong>}
          {categories.map(({ icon, name, types }) => {
            const matches = apps.filter(a => types.includes(a.icon));
            if (!matches.length) return null;
            return <button key={icon} data-place={icon} onClick={() => {
              if (matches.length === 1) open(matches[0].id);
              else { setLibrary(name); setAll(false); setQuery(''); }
            }} title={matches.length === 1 ? matches[0].title : name}>
              {era === 'xp' && (icon === 'folder' ? <XpIcon name="documents" size={24}/> : <IconImage icon={icon} size={24}/>)}<span>{name}</span>
            </button>;
          })}
        </section>
      </div>
      {era === 'xp' ? <footer className="start-xp-footer"><button data-shell-power onClick={power}><XpIcon name="shutdown" size={24}/>关闭计算机</button></footer>
        : <footer className="start-win7-footer"><button data-shell-power onClick={power}>关机</button></footer>}
    </>}
    {era === 'win10' && <div className="start-win10-body">
      <nav className="start-rail">
        <button aria-label="所有应用" aria-pressed={all} onClick={() => { setQuery(''); setAll(!all); }}>☰</button>
        {['folder', 'photos', 'settings'].map(icon => {
          const a = apps.find(item => item.icon === icon);
          return a && <button key={a.id} aria-label={a.title} title={a.title} onClick={() => open(a.id)}><IconImage icon={a.icon} size={21}/></button>;
        })}
        {modernPower}
      </nav>
      <section className="start-win10-content">{input}
        <div className="menu-section-title">{query ? '搜索结果' : all ? '所有应用' : '常用应用'}</div>
        <div className="series-program-list">{results.map(a => entry(a, 28, true))}{noMatches}</div>
      </section>
      {!query && !all && <section className="series-tile-section"><div className="menu-section-title">生活动态</div>
        <div className="start-tiles">{apps.slice(0, 9).map(a => entry(a, 45))}</div>
      </section>}
    </div>}
    {era === 'win11' && <div className="start-win11-body">{input}
      <div className="start-section-heading"><strong>{query ? '搜索结果' : all ? '所有应用' : '已固定'}</strong>
        <button type="button" aria-expanded={all} onClick={() => { setQuery(''); setAll(!all); }}>{all ? '‹　返回' : '所有应用　›'}</button>
      </div>
      <div className={all || query ? 'series-program-list' : 'start-win11-grid'}>{results.map(a => entry(a, all || query ? 26 : 39, !!query || all))}{noMatches}</div>
      {!query && !all && <><div className="start-section-heading recommended-heading"><strong>推荐的项目</strong></div>
        <div className="start-recommended">{recent.map(a => entry(a, 28, true))}{!recent.length && <span className="recommended-placeholder">最近打开的项目会显示在这里</span>}</div>
      </>}
      <footer className="start-user-footer"><span>{avatar}陈默</span>{modernPower}</footer>
    </div>}
  </div>;
}
