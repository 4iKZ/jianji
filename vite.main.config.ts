import { defineConfig } from 'vite';

// 主进程构建配置。@electron-forge/plugin-vite 会自动注入：
// - external（electron、Node 内建模块）
// - define（MAIN_WINDOW_VITE_DEV_SERVER_URL / MAIN_WINDOW_VITE_NAME）
// - 输出 .vite/build/main.cjs（CJS 格式，规避 ESM 主进程兼容问题）
export default defineConfig({});
