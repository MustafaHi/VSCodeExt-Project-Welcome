import { defineConfig } from 'vite';

export default defineConfig(async () => {
  const { svelte } = await import('@sveltejs/vite-plugin-svelte');

  return {
    root: 'webview-src',
    base: './',
    plugins: [svelte()],
    build: {
      outDir: '../media/dist',
      emptyOutDir: true,
      cssCodeSplit: false,
      rollupOptions: {
        output: {
          entryFileNames: 'app.js',
          chunkFileNames: '[name].js',
          assetFileNames: (info) =>
            info.name?.endsWith('.css') ? 'styles.css' : '[name][extname]'
        }
      }
    }
  };
});
