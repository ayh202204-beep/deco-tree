import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 部署形态：Express 单端口托管 dist/，前端挂在站点根路径
export default defineConfig({
  plugins: [vue()],
  base: '/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
})
