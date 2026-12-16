/**
 * 文件路径: src/main.ts
 * 功能: 应用主入口
 */

import { createSSRApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';

export function createApp() {
  const app = createSSRApp(App);
  
  // 使用 Pinia
  const pinia = createPinia();
  app.use(pinia);
  
  return {
    app
  };
}


