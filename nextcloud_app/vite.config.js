import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
    plugins: [vue()],
    build: {
        // Output to project root so JS goes to js/ and CSS to css/,
        // matching Nextcloud's script()/style() PHP helpers.
        // emptyOutDir:false prevents wiping source files.
        outDir: '.',
        emptyOutDir: false,
        rollupOptions: {
            input: {
                'smartmeter-main': 'src/main.js',
            },
            output: {
                entryFileNames: 'js/[name].js',
                chunkFileNames: 'js/chunks/[name]-[hash].js',
                assetFileNames: (assetInfo) => {
                    if (assetInfo.names?.some((n) => n.endsWith('.css'))) {
                        return 'css/[name][extname]'
                    }
                    return 'js/assets/[name]-[hash][extname]'
                },
            },
        },
    },
})
