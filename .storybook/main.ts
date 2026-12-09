import { existsSync, readFileSync } from 'node:fs'
import { basename, extname, resolve, sep } from 'node:path'
import process from 'node:process'
import type { StorybookConfig } from '@storybook-vue/nuxt'
import type { PluginOption } from 'vite'

function stripPluginByName(plugins: PluginOption[] | undefined, targetName: string): PluginOption[] {
  if (!plugins) return []
  return plugins.flatMap((plugin): PluginOption[] => {
    if (Array.isArray(plugin)) {
      return [stripPluginByName(plugin, targetName)]
    }
    if (plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === targetName) {
      return []
    }
    return [plugin]
  })
}

const FONT_MIME_TYPES: Record<string, string> = {
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.eot': 'application/vnd.ms-fontobject',
}

const config: StorybookConfig = {
  stories: [
    '../app/components/**/*.stories.@(js|jsx|mjs|ts|tsx|mdx)',
  ],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-mcp',
    '@chromatic-com/storybook',
    '@storybook/addon-vitest',
  ],
  framework: {
    name: '@storybook-vue/nuxt',
    options: {
      docgen: {
        plugin: 'vue-component-meta',
        tsconfig: 'tsconfig.json',
      },
    },
  },
  features: {
    componentsManifest: true,
    docgenServer: true,
  },
  viteFinal(viteConfig) {
    // @nuxt/fonts' nuxt-fonts-public-assets middleware passes `{ path: req.url }` without `node.res`
    // to h3's setResponseHeader() when buildId === 'storybook', crashing Node on /_fonts/* requests.
    const fontCacheDir = resolve(process.cwd(), 'node_modules/.cache/nuxt/fonts/meta/data/fonts')
    const plugins = stripPluginByName(viteConfig.plugins, 'nuxt-fonts-public-assets')
    plugins.push({
      name: 'storybook-nuxt-fonts-safe-assets',
      configureServer(server) {
        server.middlewares.use('/_fonts', (req, res) => {
          const cleanPath = (req.url || '').split('?')[0] || ''
          const filename = basename(cleanPath)
          const filePath = filename ? resolve(fontCacheDir, filename) : ''
          if (!filename || !filePath.startsWith(fontCacheDir + sep) || !existsSync(filePath)) {
            res.statusCode = 404
            res.end()
            return
          }
          const mime = FONT_MIME_TYPES[extname(filename)] || 'application/octet-stream'
          res.setHeader('Content-Type', mime)
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
          res.end(readFileSync(filePath))
        })
      },
    })
    // Prevent real OPFS SQLite worker boot, Firebase session redirects, and auth.global.ts navigation
    // from running inside Storybook canvases or multi-iframe Autodocs pages.
    plugins.push({
      name: 'storybook-nuxt-runtime-stubs',
      enforce: 'pre',
      transform(_code, id) {
        const normalizedId = id.replace(/\\/g, '/').split('?')[0] || ''
        if (normalizedId.endsWith('/app/middleware/auth.global.ts')) {
          return {
            code: 'export default defineNuxtRouteMiddleware(() => {})',
            map: null,
          }
        }
        if (normalizedId.endsWith('/app/plugins/sync.client.ts') || normalizedId.endsWith('/app/plugins/auth-session.client.ts')) {
          return {
            code: 'export default defineNuxtPlugin(() => {})',
            map: null,
          }
        }
        if (normalizedId.endsWith('/nuxt/dist/app/plugins/island-link-navigation.client.js')) {
          return {
            code: `import { defineNuxtPlugin } from '../nuxt.js'\nexport default defineNuxtPlugin(() => {})`,
            map: null,
          }
        }
        if (normalizedId.endsWith('/app/plugins/api.ts')) {
          return {
            code: `
export default defineNuxtPlugin((nuxtApp) => {
  const callStorybookFetch = (request: unknown, opts?: unknown) => {
    const fn = (globalThis as { __tamagoStorybookFetch?: (r: unknown, o?: unknown) => Promise<unknown> }).__tamagoStorybookFetch
    if (typeof fn === 'function') return fn(request, opts)
    return Promise.reject(new Error(\`No Storybook mock handler for \${String(request)}\`))
  }
  const apiFetch = Object.assign(callStorybookFetch, {
    raw: callStorybookFetch,
    native: globalThis.fetch?.bind(globalThis),
    create: () => apiFetch,
  })
  ;(globalThis as Record<string, unknown>).$fetch = apiFetch
  ;(nuxtApp as Record<string, unknown>).$fetch = apiFetch
  return { provide: { api: apiFetch } }
})
`,
            map: null,
          }
        }
        return null
      },
    })
    // Storybook Docs renders multiple story canvases concurrently, and @storybook-vue/nuxt's preview
    // overwrites the global `getNuxtAppCtx("nuxt-app")` during async `applyPlugins`, causing
    // `useRouter()` in nuxt:chunk-reload / nuxt:router to read `undefined.beforeEach`.
    // Serialize `setup(...)` calls so each canvas finishes Nuxt plugin initialization atomically.
    plugins.push({
      name: 'storybook-nuxt-serialize-setup',
      enforce: 'pre',
      transform(code, id) {
        const normalizedId = id.replace(/\\/g, '/').split('?')[0] || ''
        if (!normalizedId.endsWith('/@storybook-vue/nuxt/dist/preview.mjs')) return null
        if (!code.includes('setup(async (_vueApp, storyContext) => {')) return null
        const patched = code
          .replace(
            'setup(async (_vueApp, storyContext) => {',
            'let __sbNuxtSetupQueue = Promise.resolve();\nsetup((_vueApp, storyContext) => {\n  const __run = async () => {',
          )
          .replace(
            'await applyPlugins(nuxt, pluginsTyped);',
            'await globalThis.__tamagoBeforeNuxtPlugins?.(nuxt, storyContext);\n  await applyPlugins(nuxt, pluginsTyped);',
          )
          .replace(
            /await nuxt\.hooks\.callHook\("app:suspense:resolve"\);\s*\}\);/,
            'await nuxt.hooks.callHook("app:suspense:resolve");\n  };\n  const __next = __sbNuxtSetupQueue.then(__run, __run);\n  __sbNuxtSetupQueue = __next.catch(() => {});\n  return __next;\n});',
          )
        if (patched === code) return null
        return { code: patched, map: null }
      },
    })
    return { ...viteConfig, plugins }
  },
}

export default config
