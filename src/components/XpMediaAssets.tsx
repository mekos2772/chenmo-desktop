import '../themes/xp/media.css';

type ViewerAsset = `viewer-${'previous' | 'next' | 'zoom-in' | 'zoom-out' | 'fit' | 'rotate'}`;
type RecorderAsset = `recorder-${'start' | 'end' | 'play' | 'stop'}`;
type WmpAsset = `wmp-${'play' | 'pause' | 'stop' | 'previous' | 'next' | 'mute'}`;
type MediaAssetName = ViewerAsset | RecorderAsset | WmpAsset;

/** Original application art, statically extracted from the documented XP PE resources. */
export function XpMediaAsset({ name }: { name: MediaAssetName }) {
  const isWmp = name.startsWith('wmp-');
  const width = name.startsWith('viewer-') ? 16 : name.startsWith('recorder-') ? 25 : name === 'wmp-play' || name === 'wmp-pause' ? 36 : 24;
  const height = name.startsWith('viewer-') ? 16 : name.startsWith('recorder-') ? 17 : width;
  return <span className={'xp-media-asset ' + name} aria-hidden="true" style={{ width, height }}>
    {isWmp ? (['normal', 'hover', 'down', 'disabled'] as const).map(state =>
      <img key={state} className={'xp-media-state xp-media-state-' + state}
        src={'/assets/themes/xp/media-original/' + name + '-' + state + '.png'}
        width={width} height={height} alt="" draggable={false} />)
      : <img src={'/assets/themes/xp/media-original/' + name + '.png'} width={width} height={height} alt="" draggable={false} />}
  </span>;
}
