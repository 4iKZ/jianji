import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { VitePlugin } from '@electron-forge/plugin-vite';

const config: ForgeConfig = {
  packagerConfig: {
    name: 'MeetingDesk',
    executableName: 'MeetingDesk',
    asar: true,
  },
  rebuildConfig: {},
  makers: [new MakerSquirrel({
    authors: 'MeetingDesk Contributors',
  })],
  plugins: [
    new VitePlugin({
      // 主进程与预加载脚本分别构建为 .vite/build/*.cjs
      build: [
        { entry: 'src/main/main.ts', config: 'vite.main.config.ts' },
        { entry: 'src/preload/preload.ts', config: 'vite.preload.config.ts' },
      ],
      // 渲染进程构建到 .vite/renderer/main_window/
      renderer: [
        { name: 'main_window', config: 'vite.renderer.config.ts' },
      ],
    }),
  ],
};

export default config;
