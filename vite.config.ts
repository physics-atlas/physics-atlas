/// <reference types="vitest/config" />
import { defineConfig, runnerImport } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

// `npm run dev` compiles content/ once at startup; this recompiles whenever a
// concept file changes, so an edit shows up on the map without restarting
// (the regenerated src/data/concepts.json then reloads as usual). Page files
// are loaded as they are and reload by themselves; a change to one, or to a
// concept they link to, re-runs the page check so a problem shows in the terminal.
function recompileContent(): Plugin {
  const concepts = resolve('content/concepts')
  const pages = resolve('content/pages')
  return {
    name: 'recompile-content',
    apply: 'serve',
    configureServer(server) {
      server.watcher.add([concepts, pages])
      const script = (name: string) =>
        new Promise<boolean>((done) =>
          execFile(process.execPath, [`scripts/${name}`], (error, stdout, stderr) => {
            if (error) server.config.logger.error(stderr.trim() || error.message, { timestamp: true })
            else server.config.logger.info(stdout.trim(), { timestamp: true })
            done(!error)
          }),
        )
      const run = async (file: string) => {
        const path = resolve(file)
        if (path.startsWith(concepts)) {
          if (await script('compile-concepts.mjs')) await script('check-pages.mjs')
        } else if (path.startsWith(pages)) await script('check-pages.mjs')
      }
      server.watcher.on('add', run).on('change', run).on('unlink', run)
    },
  }
}

/** Where the site is served: the plain pages, llms.txt and the sitemap give full addresses (public/robots.txt has it too). */
const SITE_URL = 'https://physics-atlas.gnmdaudt.workers.dev'

// The atlas as plain text, for AI tools and search engines, which mostly don't
// run the app (src/plain/plainPages.ts). Only in the build: `npm run preview` shows it.
function plainPages(): Plugin {
  // Written out, not imported: src/ is typechecked under its own tsconfig.
  type Plain = {
    buildPlainSite: (graph: unknown, pages: Record<string, string[]>, site: string) => { files: Record<string, string>; front: string }
  }
  const load = async <T>(file: string) => (await runnerImport<T>(resolve(file), { configFile: false, logLevel: 'error' })).module
  const writtenPages = () => {
    const pages: Record<string, string[]> = {}
    for (const entry of readdirSync('content/pages', { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const file = (depth: number) => resolve('content/pages', entry.name, `depth-${depth}.md`)
      const depths: string[] = []
      while (existsSync(file(depths.length + 1))) depths.push(readFileSync(file(depths.length + 1), 'utf8'))
      pages[entry.name] = depths
    }
    return pages
  }
  const build = async () => {
    const { buildPlainSite } = await load<Plain>('src/plain/plainPages.ts')
    const { concepts } = await load<{ concepts: unknown }>('src/data/loadConcepts.ts')
    return buildPlainSite(concepts, writtenPages(), SITE_URL)
  }
  let front = ''
  return {
    name: 'plain-pages',
    apply: 'build',
    async buildStart() {
      const site = await build()
      front = site.front
      for (const [fileName, source] of Object.entries(site.files)) this.emitFile({ type: 'asset', fileName, source })
    },
    transformIndexHtml(html) {
      const root = '<div id="root"></div>'
      if (!html.includes(root)) throw new Error(`index.html: "${root}" not found — the plain front page goes inside it`)
      return html.replace(root, () => `<div id="root">${front}</div>`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), recompileContent(), plainPages()],
  test: {
    // Vitest 5 caches transformed modules on disk, keyed by their own content,
    // so an import.meta.glob (the proposal fixtures) keeps the file list it was
    // first expanded with: an added or broken fixture would go unnoticed.
    fsModuleCache: false,
  },
})
