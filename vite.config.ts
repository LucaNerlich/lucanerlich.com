import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import macros from 'unplugin-parcel-macros'
import { defineConfig } from 'vite'
import { docsPlugin } from './plugins/docs.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [macros.vite(), docsPlugin(), react(), babel({ presets: [reactCompilerPreset()] })],
  build: {
    target: ['es2022'],
  },
  optimizeDeps: {
    exclude: ['@react-spectrum/s2/style'],
  },
  ssr: {
    noExternal: ['@react-spectrum/s2'],
  },
})
