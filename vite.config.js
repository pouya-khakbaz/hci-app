// Vite settings.
//
// Two ways to run the app:
//   npm run dev    -> http://localhost:5173  (desktop preview, plain HTTP)
//   npm run phone  -> https://<computer-ip>:5174  (for the iPhone)
//
// Phones only allow the camera and motion sensors on HTTPS pages, so the
// "phone" mode adds a self-signed certificate. The phone shows a warning the
// first time; tap "Show details" -> "visit this website" to continue.
//
// Both also run the research team's side (server/api.js): phones send their
// data to this computer, and the route planner (planner.html) saves routes.
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { fileURLToPath } from 'node:url';
import { streetsmartApi } from './server/api.js';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [streetsmartApi({ root, liveRelay: mode === 'phone' }), ...(mode === 'phone' ? [basicSsl()] : [])],
  build: {
    rollupOptions: {
      // Three pages: the phone app, the route planner and the live view.
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        planner: fileURLToPath(new URL('planner.html', import.meta.url)),
        live: fileURLToPath(new URL('live.html', import.meta.url)),
      },
    },
  },
  server: {
    // Received data and the route are read by the server, not the app:
    // changes to them must not reload the phone mid-survey.
    watch: { ignored: ['**/data/**'] },
    // Live view (D16): phones send their screens to the phone server (5174).
    // The desktop server passes live-view requests on to it, so
    // http://localhost:5173/live.html shows the phones too.
    proxy:
      mode === 'phone'
        ? undefined
        : { '/api/live': { target: 'https://localhost:5174', secure: false, changeOrigin: true } },
  },
  test: {
    include: ['tests/**/*.test.js'],
  },
}));
