import { useEffect, useState } from 'react';

/** One 1024×768 desktop; every window and pointer uses its logical coordinates. */
export function useDesktopScale(): number {
  const measure = () => Math.min(window.innerWidth / 1024, window.innerHeight / 768);
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const resize = () => setScale(measure());
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  return scale;
}
