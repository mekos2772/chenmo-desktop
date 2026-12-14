import { useMemo, useState } from 'react';
import type { Context, Message } from '../core/types';
import { Chat } from '../ui/Chat';
import type { Contact } from '../ui/contracts';
import { Photo } from '../photos/Photo';
import type { PhotoId } from '../core/types';
import { reconnected } from './messages';
import './recovery.css';

interface SentPhoto { messageId: string; name: string; data?: string; source: 'night' | 'soft' | 'family' | 'original'; }

export interface Win11ChatProps { ctx: Context; chapter: 8 | 9; }

type Copy = { name: string; data: string; source: 'family'|'night'; blur: number };
function savedCopyList(raw: string): Copy[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    return Array.isArray(value) ? value.filter((row): row is Copy => Boolean(row)
      && typeof row === 'object' && typeof (row as { name?: unknown }).name === 'string'
      && typeof (row as { data?: unknown }).data === 'string') : [];
  } catch { return []; }
}

export function Win11Chat({ ctx, chapter }: Win11ChatProps) {
  const selectedKey = `c${chapter}.chat.selected`;
  const [contact, setContact] = useState(ctx.str(selectedKey, 'wx.qing'));
  const [attachment, setAttachment] = useState<'file' | 'photo' | null>(null);
  const [attachmentError, setAttachmentError] = useState('');
  const [photoPreview, setPhotoPreview] = useState<{ row?: SentPhoto; id: PhotoId } | null>(null);
  const serializedPhotos = ctx.str('c8.chat.sentPhotoRows', '[]');
  const sentPhotoRows = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(serializedPhotos);
      return Array.isArray(parsed) ? parsed.filter((row): row is SentPhoto => Boolean(row) && typeof row === 'object'
        && typeof (row as { messageId?: unknown }).messageId === 'string'
        && typeof (row as { name?: unknown }).name === 'string') : [];
    } catch { return []; }
  }, [serializedPhotos]);
  const rawCopies = ctx.str('c8.photo.savedCopies');
  const savedCopies = useMemo(()=>savedCopyList(rawCopies),[rawCopies]);
  const received = chapter===9 && ctx.has('c9.originalAvailable') && ctx.has('c9.originalReceived');
  const exposed = chapter===9 && ctx.has('c9.photo.editedData');
  const recoveredPhotoExists = ctx.has('c7.rescued') && !ctx.has('c8.photo.recoveredDeleted');
  const fileExists = ctx.has('c8.work.pdfExported');
  const contacts: Contact[] = [
    { thread: 'wx.qing', name: '方晴', app: 'win11-chat', subtitle: ctx.state.online ? '在线' : '离线' },
    { thread: 'wx.sun', name: '孙姐', app: 'win11-chat', subtitle: '工作　·　稍后回复' },
    { thread: 'wx.mom', name: '妈妈', app: 'win11-chat', subtitle: '家人' },
  ];
  const selectedContact = contacts.find((row) => row.thread === contact) ?? contacts[0];

  const reply = (thread: string, from: string, text: string, id: string, ms = 1150) => ({
    id, remaining: ms, effect: { ifOnline: true, actor: 'system' as const,
      message: { thread, from, text, id: `${id}.message` }, sound: 'wechat' as const },
  });

  const messageEffect = (text: string) => {
    const answer = (body: string) => ({schedule:[reply(contact,selectedContact.name,body,`c${chapter}.chat.reply.${ctx.state.revision}`)]});
    if (contact === 'wx.mom' && ctx.state.ending === 'restore') return answer(text.trim() === '妈' ? '嗯？' : '怎么了？');
    if (contact === 'wx.sun') {
      if (/备用|留.{0,5}电脑/.test(text)) return answer('备用电脑我先给你留着。电源线跟机器放一起了。');
      if (/能开|导成|导个|PDF/i.test(text)) return answer('行，发过来我看看。');
      if (/明早|明天|晚上再改/.test(text)) return answer('行，别今晚又发个零点版。');
      if (/表|文件/.test(text)) return answer('发个小的 PDF，我核一下数。');
    }
    if (contact === 'wx.qing') {
      if (ctx.state.ending === 'restore') return answer(/电话/.test(text) ? '好。那我等会儿再找你。' : /说不清/.test(text) ? '那先不用说。你人没事就行。' : '好。');
      if (ctx.state.ending === 'clean') return /说重了/.test(text) ? answer('嗯，先吃饭吧。') : undefined;
      if (/都怪你/.test(text)) return {...answer('我只是把原来的照片发给你。你今天这样说话，我也不知道该接什么。'),set:{'c9.chat.argument':true}};
      if (/几个人|多少人/.test(text)) return answer('六个，算上你。还有两个人在窗外收灯架，没赶上这张。');
      if (/谁问/.test(text)) return answer('记不清群里是哪位同学了，说你那个发小想对一下原图。');
      if (/我先留着/.test(text)) return answer('好。');
      if (/旧系统|四十二|42.8/.test(text)) return answer('我昨天也说要扔三箱书。那是我看过的。你现在还不知道里面是什么呢。');
      if (/稿子|审稿/.test(text)) return answer('稿子发了。他说“不用急”，上个小时催了三遍。');
      if (/二十八|书架/.test(text)) return answer('露一截比我膝盖撞一截好。你周六到现场再反驳。');
      if (/一米二五/.test(text)) return answer('那行，我一会儿再量量墙角。');
      if (/读不到|无介质|显示零/.test(text)) return answer('那先别再往盘上做事。确认一次和确认二十次不一样。');
      if (/不想做|不吃晚饭/.test(text)) return answer('那点个汤粉，别点两份同口味的干拌面。');
      if (chapter===8 && ctx.has('c8.cameraFound') && /电影票|哪场|哪一场/.test(text)) return answer('你记得啊。散场以后下大雨，咱俩在售票口把下一场预告都看完了。');
      if (/相机|备份|原文件|发吧|传吧|发我|传给我/.test(text) && (chapter === 9 || ctx.has('c8.cameraFound'))) return answer(chapter === 8 ? '按文件传。六点多你再开电脑吧，别在这儿等我挑。' : '卡里的没怎么动过。我当时觉得拍得太黑，一直没翻过。');
      if (/玻璃|看不见我/.test(text)) return answer(ctx.has('c9.chat.sentExposure')?'我不知道。会不会前面有人挡了？':'太黑了，你说哪儿？');
      if (/其他五个/.test(text) && ctx.has('c9.chat.sentExposure')) return answer('……我看到了。先别再往那个盘里写了。文件先放着。');
    }
    if (contact === 'wx.mom' && /复查|药/.test(text)) return answer('单子都在那个透明袋里。吃过了，我看着他吃的。你自己饭吃了没？');
    if (contact === 'wx.qing' && /备份|老箱|相机/.test(text)) {
      return { schedule: [reply(contact, '方晴', '可能在老箱子里。我还没翻完抽屉，不保证能读。', `c${chapter}.qing.backup.${ctx.state.revision}`)] };
    }
    if (contact === 'wx.qing' && /番茄|鸡蛋|晚饭/.test(text)) {
      return { schedule: [reply(contact, '方晴', '买两个番茄和鸡蛋吧。你别又站超市里问我冰箱还有没有。', `c${chapter}.qing.dinner.${ctx.state.revision}`)] };
    }
    if (contact === 'wx.qing' && /大学|活动室|胶带/.test(text)) {
      return { schedule: [reply(contact, '方晴', '我记得活动室那次。胶带最后还是在我手上，你当时也没提醒我。', `c${chapter}.qing.campus.${ctx.state.revision}`)] };
    }
    if (contact === 'wx.mom' && /妈|药|到家/.test(text)) {
      return { schedule: [reply(contact, '妈妈', '嗯？到家没？你爸药放在饭碗旁边了，别又忘了自己吃饭。', `c${chapter}.mom.check-in.${ctx.state.revision}`, 1600)] };
    }
    return undefined;
  };

  const onSend = (text: string) => messageEffect(text);
  const onSelect = (next: string) => {
    setContact(next);
    ctx.act({ set: { [selectedKey]: next } });
  };

  const sendAttachment = (name: string, source: 'pdf' | 'photo' | 'original' | 'adjusted') => {
    if (!ctx.state.online) {
      setAttachmentError('网络连接已断开；文件没有发送。');
      return;
    }
    if (source === 'pdf' && (!fileExists || contact !== 'wx.sun')) return;
    const copy = savedCopies.find((row) => row.name === name);
    const recovered = name === '2011-05_社团夜拍_硬盘版.jpg' && recoveredPhotoExists;
    if (source !== 'pdf' && contact !== 'wx.qing' && !(contact==='wx.mom' && copy?.source==='family')) return;
    if (source === 'photo' && !copy && !recovered) return;
    if (source === 'original' && !received || source === 'adjusted' && !exposed) return;
    const messageId = `c${chapter}.attachment.${ctx.state.revision}`;
    const current = sentPhotoRows;
    const set: Record<string, string | boolean | string[]> = {};
    const message = { id: messageId, from: '陈默', text: `发送文件：${name}`, thread: contact };
    if (source === 'pdf') {
      set['c8.work.pdfSent'] = true;
      const response = ctx.num('c8.work.pdfTotal',1250) !== 1250 ? '总数还不对。南城那批展架只签收了一次。' : ctx.num('c8.work.pdfPages') === 3 ? '收到，三页，数没问题。你今天就到这儿吧。' : '这版有四页，最后一行掉到下一页了。页边距再收一点。';
      ctx.act({ set, message, log: 'c8.work.pdf-sent', detail: `发送 ${name} 给孙姐。`, target: contact, schedule: [reply(contact,'孙姐',response,`c8.pdf.reply.${ctx.state.revision}`)] });
    } else {
      const actualData = source==='adjusted'?ctx.str('c9.photo.editedData'):source==='original'?'':copy?.data ?? (recovered ? ctx.str('c8.photo.recoveredData') : '');
      const blurred = (copy?.blur ?? ctx.num('c8.photo.recoveredBlur')) > 0;
      const reflection = source==='adjusted' && ctx.num('c9.photo.editedEV')>=3.5;
      const row: SentPhoto = { messageId, name, ...(actualData ? { data: actualData } : {}), source: source==='original' || source==='adjusted'?'original':copy?.source==='family'?'family':blurred?'soft':'night' };
      const all = [...current.filter((item) => item.messageId !== messageId), row];
      const response = contact==='wx.mom'?'花市那张？别发朋友圈，头发都被吹乱了。':row.source==='original' ? reflection?'你怎么拉成这样。':'太黑了，你说哪儿？' : row.source==='family' ? '调亮一点挺好。你别把皮磨得跟蜡一样，她说那不是她。' : blurred ? '比原来干净，不过头发边上好像少了一点。记得另存，别把最原来那份改没了。' : '想起来了，胶带就在我手上。那台小相机晚上就那样。';
      const schedule=[reply(contact,selectedContact.name,response,`c${chapter}.photo.reply.${ctx.state.revision}`,1500)];
      if(reflection)schedule.push(reply(contact,'方晴','等一下。你后面那块是什么？',`c9.photo.reflection.${ctx.state.revision}`,4200));
      ctx.act({message:{...message,photo:row.source},target:contact,log:`c${chapter}.photo.sent`,detail:`发送 ${name} 给${selectedContact.name}。`,set:{[`c${chapter}.photo.sent`]:true,'c8.chat.sentPhotoRows':JSON.stringify(all),...(reflection?{'c9.chat.sentExposure':true}:{})},schedule});
    }
    setAttachment(null);
    setAttachmentError('');
  };

  const fileNames = fileExists ? ['六月门店活动表_核对版.pdf'] : [];
  const sentDetails = (message: Message) => {
    const row = sentPhotoRows.find((item) => item.messageId === message.id);
    if (!row) return null;
    return <button type="button" className="sy-old-chat-file" data-testid="sy-old-chat-photo" onClick={()=>setPhotoPreview({row,id:row.source})}>{row.data ? <img src={row.data} alt={row.name} /> : <Photo id={row.source} alt={row.name} />}</button>;
  };

  if (ctx.has('c7.signedOut')) return <main className="sy-old sy-old-login"><h1>微信</h1><p>陈默</p><button type="button" disabled={!ctx.state.online} data-testid="sy-old-login" onClick={()=>ctx.act(reconnected(ctx,true,true))}>{ctx.state.online?'登录微信':'网络已断开'}</button></main>;
  return (
    <main className="sy-old-chat-window" data-sy-old="win11-chat">
      <Chat
        ctx={ctx} thread={contact} name={selectedContact.name} app="win11-chat" variant="wechat4" contacts={contacts}
        onSelect={onSelect} onSend={onSend} onFile={() => { setAttachment('file'); setAttachmentError(''); }}
        onChoosePhoto={() => { setAttachment('photo'); setAttachmentError(''); }}
        onPhoto={(id) => {
          const row = [...sentPhotoRows].reverse().find((item) => item.source === id);
          setPhotoPreview({ row, id });
        }}
        footer={contact==='wx.qing' && chapter===9 && ctx.has('c9.originalOfferReceived') && !ctx.state.ending ? <button className="sy-old-incoming" type="button" data-testid="sy-old-chat-incoming" onClick={()=>ctx.open('original-transfer')}>DSC_0518.JPG　·　{ctx.has('c9.originalAvailable')?'已接收，查看文件':'接收文件'}</button> : null}
        messageExtra={sentDetails}
        choices={ctx.state.ending==='restore' && contact==='wx.qing' ? ['我想先给家里打个电话。','我现在有点说不清。','你能先别问我吗？'] : ctx.state.ending==='restore' && contact==='wx.mom' ? ['妈','能打个电话吗？'] : contact === 'wx.qing'
          ? [...(chapter===8 && ctx.has('c8.cameraFound')?['电影票是那场散场下雨的吧？','好，六点多发我。']:[]),'稿子发了吗？', '你说的书架还是二十八厘米？', '番茄和鸡蛋要买哪些？', '你那边有备份吗？', '我找到大学活动室那张了。']
          : contact === 'wx.sun' ? ['六月门店活动表已经导成 PDF。', '我先留着明天改。']
            : ['妈，我刚整理完一点东西。', '我晚点给你打电话。']}
      />
      {attachment && <div className="sy-old sy-old-modal-backdrop" role="presentation">
        <section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-attach-title">
          <h2 id="sy-old-attach-title">{attachment==='photo'?'图片':'文档'}　›　选择文件</h2>
          <p>接收方：{contact === 'wx.sun' ? '孙姐' : contact === 'wx.qing' ? '方晴' : '妈妈'}</p>
          {attachment === 'file' && contact === 'wx.sun' && fileNames.map((name) => <div className="sy-old-row" key={name}><span className="sy-old-row-main">{name}</span><button type="button" data-testid="sy-old-send-pdf" onClick={() => sendAttachment(name, 'pdf')}>发送</button></div>)}
          {attachment === 'photo' && savedCopies.filter(copy=>contact==='wx.qing'||contact==='wx.mom' && copy.source==='family').map((copy) => <div className="sy-old-row" key={copy.name}><span className="sy-old-row-main">{copy.name}　·　{copy.source==='family'?'图片':'照片待整理'}</span><button type="button" data-testid="sy-old-send-edited-photo" onClick={() => sendAttachment(copy.name, 'photo')}>发送</button></div>)}
          {attachment === 'photo' && contact === 'wx.qing' && <>
            {received && <div className="sy-old-row"><span className="sy-old-row-main">DSC_0518.JPG</span><button type="button" data-testid="sy-old-send-original" onClick={()=>sendAttachment('DSC_0518.JPG','original')}>发送</button></div>}
            {exposed && <div className="sy-old-row"><span className="sy-old-row-main">DSC_0518_调整.jpg</span><button type="button" data-testid="sy-old-send-exposure" onClick={()=>sendAttachment('DSC_0518_调整.jpg','adjusted')}>发送</button></div>}
            {recoveredPhotoExists && <div className="sy-old-row"><span className="sy-old-row-main">2011-05_社团夜拍_硬盘版.jpg</span><button type="button" data-testid="sy-old-send-recovered-photo" onClick={() => sendAttachment('2011-05_社团夜拍_硬盘版.jpg', 'photo')}>发送</button></div>}
          </>}
          {attachment === 'file' && contact !== 'wx.sun' && <p>当前联系人没有可发送的工作 PDF。</p>}
          {attachment === 'photo' && contact !== 'wx.qing' && (contact!=='wx.mom'||!savedCopies.some(copy=>copy.source==='family')) && <p>没有可供发送的照片。</p>}
          {attachment === 'file' && contact === 'wx.sun' && !fileExists && <p>本机没有已导出的 PDF 文件。</p>}
          {attachment === 'photo' && contact === 'wx.qing' && !savedCopies.length && !recoveredPhotoExists && !received && !exposed && <p>没有可供发送的本机照片副本。</p>}
          {attachmentError && <p className="sy-old-status" role="status">{attachmentError}</p>}
          <div className="sy-old-modal-actions"><button type="button" onClick={() => setAttachment(null)}>取消</button></div>
        </section>
      </div>}
      {photoPreview && <div className="sy-old sy-old-modal-backdrop" role="presentation"><section className="sy-old-modal sy-old-chat-photo-preview" role="dialog" aria-modal="true" aria-label={photoPreview.row?.name ?? '已发送的照片'}>
        <h2>{photoPreview.row?.name ?? '照片附件'}</h2>
        {photoPreview.row?.data ? <img src={photoPreview.row.data} alt={photoPreview.row.name} /> : <Photo id={photoPreview.row?.source ?? photoPreview.id} alt={photoPreview.row?.name ?? '照片附件'} />}
        <div className="sy-old-modal-actions"><button type="button" onClick={() => setPhotoPreview(null)}>关闭</button></div>
      </section></div>}
    </main>
  );
}
