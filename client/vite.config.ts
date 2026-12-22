import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const api = 'http://localhost:3000';
// In development the Vite server forwards API and sign-in calls to the Express server.
export default defineConfig({ plugins: [react()], server: { port: 5173, proxy: { '/api': api, '/auth': api, '/healthz': api } } });
