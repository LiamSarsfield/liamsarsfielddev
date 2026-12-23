import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';
import { glsl } from './scripts/glsl.ts';

export default defineConfig({
  // Where the site is published. The deploy workflow sets it to `/` for the site's own domain.
  base: process.env.PUBLIC_PATH || '/liamsarsfielddev/',
  plugins: [vue(), glsl()],
  // Leaves out the older way of writing Vue components, which this site does not use.
  define: { __VUE_OPTIONS_API__: 'false' },
  build: {
    outDir: 'dist/spa',
    manifest: true,
    // A font inside the CSS would hold up the first paint.
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/__tests__/*.spec.ts', 'scripts/__tests__/*.spec.ts'],
  },
});
