import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  define: { __MINITOOL__: false },
  server: {
    host: '127.0.0.1',
    port: 5175
  }
});
