/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Shown in the profile footer.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    // Date labels depend on the time zone; test in Pakistan time on every machine.
    env: { TZ: 'Asia/Karachi' },
  },
})
