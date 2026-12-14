import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const root = fileURLToPath(new URL('.', import.meta.url));
const workspace = resolve(root, '../../..');

export default defineConfig({
  root,
  base: '/',
  plugins: [react()],
  optimizeDeps: { include: ['react', 'react-dom/client', 'zustand', 'zustand/vanilla'] },
  publicDir: resolve(workspace, 'public'),
  server: { host: '127.0.0.1', port: 5197, strictPort: true, fs: { allow: [workspace] } },
});
