import type { ImgHTMLAttributes } from 'react';

/** Original QQ2008 artwork, statically extracted from the archived official installer. */
export function QqImage({ name, className = '', alt = '', ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { name: string }) {
  return <img {...props} className={`qq-original-art ${className}`} src={new URL(`assets/themes/xp/qq2008/${name}.png`, document.baseURI).toString()} alt={alt} draggable={false} />;
}

export function QqArrow({ direction = 'down' }: { direction?: 'down' | 'right' }) {
  return <QqImage name={`arrow-${direction}`} className="qq-arrow" width={7} height={7} aria-hidden="true" />;
}

export function QqCheck({ checked }: { checked: boolean }) {
  return <span className="oo-popup-check" aria-hidden="true">{checked && <QqImage name="menu-check" width={9} height={9} />}</span>;
}
