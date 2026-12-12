import type { Plugin } from 'vite';
export function textureManifest(): Plugin;
export function scanTextures(root: string): { manifest: Record<string, { ext: string; v: string }>; sizes: Record<string, number> };
