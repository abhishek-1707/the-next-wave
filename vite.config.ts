import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('@supabase/')) return 'vendor-supabase'
          if (id.includes('three') || id.includes('@react-three/')) return 'vendor-three'
          if (id.includes('/motion/') || id.includes('framer-motion')) return 'vendor-motion'
          if (id.includes('react-router') || id.includes('/react/') || id.includes('/react-dom/')) {
            return 'vendor-react'
          }
          if (id.includes('@vercel/')) return 'vendor-vercel'
        },
      },
    },
  },
})
