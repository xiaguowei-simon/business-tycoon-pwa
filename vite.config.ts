import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 支持 GitHub Pages 子路径部署：优先读取 VITE_BASE，默认相对路径 './' 确保任意子路径均可运行
const base = process.env.VITE_BASE || './';

export default defineConfig({
  base,
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) {
            return 'charts';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'icons';
          }
          if (id.includes('node_modules/react')) {
            return 'react-vendor';
          }
        },
      },
    },
  },
});
