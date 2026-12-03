// Vite settings.
//
// Two ways to run the app:
//   npm run dev    -> http://localhost:5173  (desktop preview, plain HTTP)
//   npm run phone  -> https://<computer-ip>:5174  (for the iPhone)
//
// Phones only allow the camera and motion sensors on HTTPS pages, so the
// "phone" mode adds a self-signed certificate. The phone shows a warning the
// first time; tap "Show details" -> "visit this website" to continue.
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ mode }) => ({
  plugins: mode === 'phone' ? [basicSsl()] : [],
  test: {
    include: ['tests/**/*.test.js'],
  },
}));
