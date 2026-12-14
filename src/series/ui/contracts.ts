import type { ReactNode } from 'react';
import type { Context, Effect, Icon, Message, PhotoId } from '../core/types';

export interface Phrase {
  text: string; reply?: string | string[]; effect?: Effect; delay?: number;
  aliases?: string[];
}
export interface Contact { thread: string; name: string; app?: string; subtitle?: string; offline?: boolean; }
export interface ChatProps extends Contact {
  ctx: Context; contacts?: Contact[]; variant?: 'qq08' | 'qq12' | 'qq14' | 'wechat' | 'wechat4';
  /** Existing history is separate from the player's persistent messages. */
  history?: {from: string; text: string; at?: string; photo?: PhotoId}[];
  historyFor?: (thread:string) => ChatProps['history'];
  choices?: (string | Phrase)[];
  /** Called for any manual send. Return an Effect to merge, false to veto. */
  onSend?: (text: string) => Effect | false | void;
  onDraft?: (text: string) => Effect | void;
  /** In-game clipboard only. No DOM clipboard data is passed. */
  onPaste?: () => Effect | false | void;
  onSelect?: (thread: string) => void;
  onPhoto?: (id: PhotoId) => void;
  /** Only the episode knows which attachments are available on this desktop. */
  onChoosePhoto?: () => void;
  onFile?: () => void; onVideo?: () => void; onRemote?: () => void;
  tools?: ReactNode; footer?: ReactNode; children?: ReactNode;
  readOnly?: boolean; typing?: boolean; placeholder?: string;
  messageExtra?: (message: Message) => ReactNode;
}
export interface NoteProps {
  ctx: Context; id: string; text: string; readOnly?: boolean; path?: string;
  onSave?: (text: string) => Effect | void; children?: ReactNode;
  onSaveAs?: (name:string,text:string)=>Effect|void; onClose?:()=>void;
}
export interface FileItem {
  id: string; name: string; icon: Icon; size?: string; date?: string;
  photo?: PhotoId; description?: string; disabled?: boolean; onOpen?: () => void;
}
export interface FolderProps {
  ctx: Context; path: string; files: FileItem[]; onUp?: () => void;
  selected?:string[]; onSelectionChange?:(ids:string[])=>void; onProperties?:(id:string)=>void;
  onOpen?: (id: string) => void; onDelete?: (id: string) => void;
  children?: ReactNode; tools?: ReactNode; thumbnails?: boolean;
}
