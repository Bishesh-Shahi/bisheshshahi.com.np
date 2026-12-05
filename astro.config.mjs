// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.bisheshshahi.com.np',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [react(), mdx(), sitemap()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  markdown: {
    // Code colours for both themes; global.css picks one from html[data-theme].
    // GitHub "default" themes keep comments above 4.5:1 contrast (the plain github-dark ones don't).
    shikiConfig: {
      themes: { light: 'github-light-default', dark: 'github-dark-default' },
      defaultColor: false,
    },
  },
});
