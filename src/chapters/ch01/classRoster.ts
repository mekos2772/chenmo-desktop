import type { OoGroupMember } from '../../engine/computerTypes';
import { cast } from '../../locales/cast';

// A full class, not just the speaking cast: 45 students and their class teacher.
// Background classmates have no new plot or private conversations.
const classmates = [
  '陈一鸣', '钱雯', '董鹏飞', '杨蕾', '王海涛', '温晓彤', '赵博文', '施敏',
  '贺志强', '袁芳', '丁俊杰', '曹慧', '张睿', '冯小娟', '刘志远', '汤丽',
  '蒋文斌', '梁晶晶', '徐晓峰', '周莹', '朱剑', '顾佳怡', '孙延松', '何婧',
  '邱明', '蔡文静', '卢向东', '胡雪梅', '谢宇航', '史丹', '江涛', '郑萍',
  '潘俊', '杨小曼', '吴劲松', '程璐', '童海洋', '李珊珊', '张骁', '毛莉', '薛超',
];
export const CH1_CLASS_MEMBERS: readonly OoGroupMember[] = [
  ...(['teacher','self','akai','xiaoyu','wanghao'] as const).map(contact => ({id:contact,name:cast[contact],contact})),
  ...classmates.map((name, index) => ({ id: 'classmate-' + (index + 1), name, offlineAtMs: index < 8 ? 60_000 + index * 43_000 : 0 })),
];
