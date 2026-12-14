import type {Context, Effect, Timed} from '../core/types';

export const originalOffer = { thread:'wx.qing', from:'方晴',id:'c9.sd-offer',text:'找到大学那次夜拍了。文件名还是 DSC_0518.JPG。你挑一个目录，我把原文件传你。' };
export const cameraInvitation:Timed = {id:'c8.camera',remaining:42000,effect:{actor:'system',ifOnline:true,noEarlierThan:'2026-06-09T16:48:00+08:00',set:{'c8.cameraFound':true},sound:'wechat',message:{thread:'wx.qing',from:'方晴',id:'c8.camera-note',text:'收拾搬家的箱子，翻出那个小银相机了。卡还在。跟三根不认识的充电线、两张过期电影票放一块。读卡器能认，我六点多把原文件传你。'}}};
export function reconnected(ctx:Context, online:boolean, login=false): Effect {
  const active=online && (login || !ctx.has('c7.signedOut'));
  const offer=active && ctx.state.chapter===9 && !ctx.has('c9.originalOfferReceived');
  return {online,log:login?'wechat.login':online?'network.connect':'network.disconnect',detail:login?'登录微信':online?'连接网络':'断开网络',sound:online?'plug':'unplug',
    set:{'c8.online':online,...(login?{'c7.signedOut':false}:{}),...(offer?{'c9.originalOfferReceived':true}:{})},
    message:offer?originalOffer:undefined,
    schedule:active && ctx.state.chapter===8 && !ctx.has('c8.cameraFound')?[{...cameraInvitation,remaining:4600}]:[],
  };
}
