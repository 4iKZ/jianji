import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { defineConfig } from 'vite';

// 渲染进程构建配置：复用现有 React + Tailwind 配置与 @ 别名。
// Forge 会合并 base:'./' 等打包所需设置，输出到 .vite/renderer/main_window/。
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src/renderer'),
    },
  },
});
