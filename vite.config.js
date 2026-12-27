import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Link previews (Discord etc.) need the full web address of the banner.
  // Set VITE_SITE_URL; on Vercel and Netlify it is found automatically.
  const env = loadEnv(mode, process.cwd(), '');
  const host = env.VERCEL_PROJECT_PRODUCTION_URL;
  const siteUrl = env.VITE_SITE_URL || (host ? `https://${host}` : env.URL || '');
  process.env.VITE_SITE_URL = siteUrl.replace(/\/$/, '');
  return { plugins: [react()] };
});
