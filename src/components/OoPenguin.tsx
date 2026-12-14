/** Compatibility export for older callers; artwork comes from the original QQ resource set. */
const icons = new URL('assets/themes/xp/qq2008/', document.baseURI).href;
export function OoPenguin({ size = 32, className }: { size?: number; className?: string }) {
  const sourceSize = size <= 16 ? 16 : size <= 32 ? 32 : 48;
  return <img src={`${icons}qq-icon-${sourceSize}.png`} width={size} height={size} alt="" aria-hidden="true" draggable={false} className={className} style={{ display: 'block', flex: '0 0 auto' }} />;
}
