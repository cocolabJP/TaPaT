import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
    // Tailwind v4のプラグインは、index.cssが最初にリクエストされた時点で
    // それまでにVite側で変換済みのファイルからのみクラス候補を収集するため、
    // 深い階層のコンポーネント（例: components/annotation/配下）がその時点で
    // まだ変換されていないと、それらのユーティリティクラスがCSSから欠落する
    // （ページを直接開いた場合など）。起動時に全ソースを事前変換させることで
    // この競合状態を防ぐ。
    warmup: {
      clientFiles: ['./src/**/*.ts', './src/**/*.tsx'],
    },
  },
  test: {
    environment: 'jsdom',
  },
})
