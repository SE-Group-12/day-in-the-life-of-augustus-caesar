/**
 * @fileoverview Vite configuration for the React client and its development server.
 */
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  server: {open: true},
  resolve: {preserveSymlinks: true},
  plugins: [react()],
  base: './'
})
