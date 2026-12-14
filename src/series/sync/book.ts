import type { Context, Effect, Facts } from '../core/types';

export type Book = 'review' | 'install' | 'warehouse' | 'cost';
export type Sheet = { name: string; headings: string[]; rows: string[][]; note: string; editable: Record<string, number> };
export const bookNames: Record<Book, string> = {
  review: '门店活动执行表_复盘.xlsx', install: '门店安装排期.xlsx',
  warehouse: '618门店活动执行表.xlsx', cost: '618门店活动执行表_复盘.xlsx',
};
export const morningNames: Record<Book, string> = {
  review: '门店活动执行表_最终版.xlsx', install: '门店安装排期_供应商.xlsx',
  warehouse: '618门店活动执行表_最终.xlsx', cost: '618门店活动执行表_上午.xlsx',
};
export const originalRows: Record<Book, string[]> = {
  review: ['42', '齐全', '齐全', ''], install: ['10/20', '10/19'],
  warehouse: ['6', '12'], cost: ['12', '6', '6', '28'],
};
export const bookKey = (book: Book) => (book === 'cost' ? 'c7.book.' : 'c6.book.') + book;
export const bookFor = (ctx: Context): Book => ctx.state.chapter === 7 ? 'cost' : ctx.state.at.startsWith('2022') ? 'review' : ctx.state.at.startsWith('2024') ? 'install' : 'warehouse';
export const bookValues = (ctx: Context, book: Book, saved = false) => {
  const draft = ctx.list(bookKey(book) + '.draft');
  const stored = ctx.list(bookKey(book) + '.saved');
  return !saved && draft.length ? draft : stored.length ? stored : originalRows[book];
};
export const bookDirty = (ctx: Context, book: Book) => ctx.list(bookKey(book) + '.draft').length > 0;
export const money = (n: number) => Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '#VALUE!';
export const bill = ([posters, stands, extra, freight]: string[]) => 1132 + Number(posters) * 4.5 + (Number(stands) + Number(extra)) * 6 + Number(freight);
export const invoice = (book: Book) => {
  switch (book) {
    case 'review': return ['仓库签收单　9 月 16 日', '展架签收 36 套，其中 6 套已经退回。已使用数量按签收扣除退回填。', '东区门头原图缺一张，两家都先标“待补”。电子券等财务核。', '补充报价　运单 0827　市内加急运费 28 元，已含税。'];
    case 'install': return ['门店回执　10 月 19 日', '南城一店　10 月 19 日，上午进场。', '南城二店　10 月 20 日，闭店后进场。', '请按回执填写安装日（如 10/19），两家店原先排反了。'];
    case 'warehouse': return ['仓库签收单　6 月 8 日', '南城店桌面展架 6 个；东城店 A3 海报 12 张。', '昨天发的报价是旧版，明天下午复盘用今天的签收数量。'];
    case 'cost': return ['供应商报价对比　6 月 9 日', '东城店 A3 海报　12 张 × 4.50 = 54.00', '南城店桌面展架　6 个 × 6.00 = 36.00', '运费　28.00　　其他门店已核　1,132.00', '南城店仅签收过一批，运费单列。'];
  }
};

export function sheets(book: Book, v: string[]): Sheet[] {
  if (book === 'review') return [
    { name: '物料实到数', headings: ['门店', '物料', '签收数', '已退回', '已使用', '备注'],
      rows: [['东城店', '玻璃贴', '24', '0', '24', '签收'], ['南城店', '展架（套）', '36', '6', v[0], '按仓库签收单'], ['东城店', '电子券', '—', '—', '待核', '等财务']],
      note: '上月退回六套，别再计入本次已使用。电子券等财务复核。', editable: { E3: 0 } },
    { name: '待补返图', headings: ['区域', '门店', '类别', '原图', '核对结果', '备注'],
      rows: [['东区', '东城一店', '门头', '缺图', v[1], '别拿群缩略图交'], ['东区', '东城二店', '门头', '小图', v[2], '待原尺寸'], ['南区', '南城店', '陈列', '已收', '齐全', '']],
      note: '东区两家先标“待补”，收到原图再确认。', editable: { E2: 1, E3: 2 } },
    { name: '费用', headings: ['供应商', '费用项目', '单号', '币种', '金额', '备注'],
      rows: [['捷运', '市内加急', '0827', 'CNY', v[3], '按补充报价']],
      note: '补充报价　运单 0827　市内加急运费 28 元，已含税。', editable: { E2: 3 } },
  ];
  if (book === 'install') return [{ name: '安装排期', headings: ['门店', '项目', '供应商', '安装日', '进场时间', '备注'],
    rows: [['南城一店', '门楣', '森合', v[0], '上午', '按回执改'], ['南城二店', '灯箱', '森合', v[1], '闭店后', '按回执改'], ['东城店', '灯箱', '森合', '10/21', '上午', '已确认']],
    note: '南边两家排反了，按门店回执改这两格。', editable: { D2: 0, D3: 1 } }];
  if (book === 'warehouse') return [{ name: '物料签收', headings: ['门店', '项目', '单位', '实到', '返图', '备注'],
    rows: [['南城店', '桌面展架', '个', v[0], '待补', '明天下午复盘'], ['东城店', 'A3 海报', '张', v[1], '待补', '孙姐在催']],
    note: '明天下午复盘，数量以 6 月 8 日仓库签收单为准。', editable: { D2: 0, D3: 1 } }];
  const extra = v[2] !== '';
  return [{ name: '物料汇总', headings: ['门店', '项目', '数量', '单价（元）', '小计（元）', '单据'],
    rows: [
      ['东城店', 'A3 海报', v[0], '4.50', money(Number(v[0]) * 4.5), '签收 006'],
      ['南城店', '桌面展架', v[1], '6.00', money(Number(v[1]) * 6), '签收 007'],
      ...(extra ? [['南城店', '桌面展架', v[2], '6.00', money(Number(v[2]) * 6), '签收 007']] : []),
      ['配送', '加急运费', '1', v[3], money(Number(v[3])), '运单 027'], ['其他门店', '已核费用', '—', '—', '1,132', '已锁定'],
      ['合计', '', '', '', money(bill(v)), ''],
    ], editable: extra ? { C2: 0, C3: 1, C4: 2, D5: 3 } : { C2: 0, C3: 1, D4: 3 },
    note: '签收单只算一次。运费另列，其他门店已核。' }];
}

export function editBook(ctx: Context, book: Book, index: number, text: string): Effect {
  const next = [...bookValues(ctx, book)];
  next[index] = text.slice(0, 22);
  const clean = bookValues(ctx, book, true).every((value, i) => next[i] === value);
  return { set: { [bookKey(book) + '.draft']: clean ? [] : next }, sound: 'key' };
}
export function saveBook(ctx: Context, book: Book, discard = false): Effect {
  const key = bookKey(book);
  const values = bookValues(ctx, book);
  const set: Facts = { [key + '.draft']: [], [key + '.prompt']: false };
  if (!discard) {
    set[key + '.saved'] = values;
    set[key + '.revision'] = ctx.num(key + '.revision') + 1;
  }
  return { set, log: key + (discard ? '.discard' : '.save'), target: bookNames[book],
    detail: (discard ? '放弃更改　' : '保存　') + bookNames[book] + (!discard && book === 'cost' ? `　合计 ${money(bill(values))} 元` : '') };
}
export function feedback(book: Book, data: string[], morning: boolean): [string, boolean] {
  if (morning) return [book === 'cost' ? '还是原来那个数。你把今天改的那份发我？' : book === 'warehouse' ? '这份是昨天的，照今天仓库签收的来。' : '还是上午那个，备注没动。', false];
  const [a, b, c, d] = data.map(cell => cell.trim());
  if (book === 'review') {
    if (+a !== 30) return ['退回来六套，得从签收数里扣。你看下我转的单子。', false];
    if (b !== '待补' || c !== '待补') return ['东区两家还没拿齐原图，都先写待补。', false];
    if (+d !== 28) return ['运单 0827 加急那一笔，按补充报价填。', false];
  }
  if (book === 'install' && (!/^(10\/19|10月19日?)$/.test(a) || !/^(10\/20|10月20日?)$/.test(b))) return ['南城一店先装，二店要等到周日闭店。', false];
  const singleReceipt = (+b === 6 && +c === 0) || (+b === 0 && +c === 6);
  if (book === 'cost' && !(+a === 12 && singleReceipt && +d === 28)) return [bill(data) === 1286 ? '还是原来那个数。记得先保存。' : '对不上。南城只收了六个，运费单列，其他门店别动。', false];
  if (book === 'warehouse' && (+a !== 6 || +b !== 12)) return ['我核过签收了，南城六个，东城十二张。', false];
  return [book === 'cost' ? '对上了。上周南城那批店面图你放哪了？不急，明早告诉我位置就行。' : book === 'warehouse' ? '收到了。我明早核，今晚别熬。' : '收到了。', true];
}
export function sendBook(ctx: Context, book: Book, version: 'morning' | 'latest' | 'checked'): Effect {
  if (!ctx.state.online || ctx.has('c7.signedOut')) return { sound: 'error' };
  const morning = version === 'morning';
  const data = morning ? originalRows[book] : bookValues(ctx, book, true);
  const [reply, ok] = feedback(book, data, morning);
  const name = morning ? morningNames[book] : version === 'checked' ? '618执行表_数量核对后.xlsx' : bookNames[book];
  const key = bookKey(book);
  const id = `${key}.attachment.${ctx.state.revision}`;
  const set: Facts = { [`${id}.data`]: data, [`${id}.book`]: book, [key+'.receipt']:'正在等对方确认…' };
  if (ok) set[key + '.delivered'] = true;
  return { ifOnline: true, set, close: 'sync.attach', log: key + '.attach', detail: `${name}　${book === 'cost' ? '合计 ' + money(bill(data)) + ' 元' : '发给孙姐'}`, target: 'wx.sun',
    message: { id, from: '陈默', thread: 'wx.sun', text: name }, sound: 'wechat',
    schedule: [{ id: `${id}.reply`, remaining: 1150, effect: { ifOnline: true, ...(ctx.state.chapter === 7 ? { ifFact: { key: 'c7.signedOut', is: false } } : {}),
      set:{[key+'.receipt']:`${name}　${ok?'已核对':'请核对后重发'}`},
      message: { thread: 'wx.sun', from: '孙姐', text: book==='cost'&&ok&&ctx.has('c7.storeTold')?'对上了。图我也找到了，谢了。':reply }, sound: 'wechat' } }] };
}
