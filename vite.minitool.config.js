import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  define: { __MINITOOL__: true },
  build: {
    outDir: 'dist-minitool',
    emptyOutDir: true,
    target: ['es2017', 'chrome61'],
    cssTarget: 'chrome61',
    sourcemap: false,
    lib: {
      entry: 'src/main.js',
      formats: ['iife'],
      name: 'AstralPianoMiniTool',
      fileName: () => 'app.js',
      cssFileName: 'style'
    }
  }
});
