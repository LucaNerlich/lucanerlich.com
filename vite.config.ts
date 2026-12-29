import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import { docsPlugin } from './plugins/docs.ts'
import { optimizeImagesPlugin } from './plugins/optimize-images.ts'
import { ssiPreviewPlugin } from './plugins/ssi-preview.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    docsPlugin(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    optimizeImagesPlugin(),
    ssiPreviewPlugin(),
  ],
  build: {
    target: ['es2022'],
  },
})
