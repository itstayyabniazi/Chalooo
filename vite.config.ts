/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // Date labels depend on the time zone; test in Pakistan time on every machine.
    env: { TZ: 'Asia/Karachi' },
  },
})
