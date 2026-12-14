import manifest from '../../assets/manifest.json';
import type { AudioSubtitleTrack } from './audioSubtitles';

export interface RuntimeAsset {
 id: string;
 kind: string;
 runtimePath: string;
 status: string;
 source: string;
 licenseStatus: string;
 sha256?: string;
 subtitles?:AudioSubtitleTrack;
 attribution?:{title:string;artist:string;sourceUrl:string;license:string;licenseUrl:string;changes:string};
}

const assets: readonly RuntimeAsset[] = manifest.assets;

export function getRuntimeAsset(id: string): RuntimeAsset | undefined {
 return assets.find((asset) => asset.id === id);
}

export function getRuntimeAssetUrl(id: string): string | undefined {
 const asset = getRuntimeAsset(id);
 if (!asset || asset.status === 'missing' || asset.kind === 'reference' || asset.kind === 'collection') return undefined;
 return new URL('assets/' + asset.runtimePath, document.baseURI).href;
}

export async function loadRuntimeAssetBlob(id: string): Promise<Blob | undefined> {
 const url = getRuntimeAssetUrl(id);
 if (!url) return undefined;
 try {
  const response = await fetch(url);
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) return undefined;
  const blob = await response.blob();
  return blob.size > 0 ? blob : undefined;
 } catch {
  return undefined;
 }
}
