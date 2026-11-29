#!/usr/bin/env node
/* oxlint-disable no-await-in-loop -- sequential on purpose: one browser page, shots taken in order */
// Builds the demo bundle (sample data only) into a temp dir, serves it, and writes screenshots to docs/screenshots/.
//   node scripts/shoot-demo.mjs [outDir]   (default docs/screenshots; needs the Playwright chromium that npm run test:e2e uses)
import { chromium } from '@playwright/test'
import { spawn, execSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = process.argv[2] ?? 'docs/screenshots'
const dist = mkdtempSync(join(tmpdir(), 'demo-dist-'))
const PORT = 4174
const PAGES = [['dashboard', '/'], ['my-goals', '/goals'], ['transactions', '/transactions'], ['analytics', '/analytics'], ['investments', '/investments'], ['settings', '/settings']]

// env -u: the demo must never see a Supabase URL or key.
execSync(`env -u VITE_SUPABASE_URL -u VITE_SUPABASE_ANON_KEY VITE_MOCK_DATA=true npx vite build --outDir ${dist} --emptyOutDir`, { stdio: 'ignore' })
const server = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
mkdirSync(out, { recursive: true })
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(`http://localhost:${PORT}`)).ok) break } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)) }
  const browser = await chromium.launch()
  for (const [name, vp, theme] of [['', { width: 1440, height: 900 }, 'light'], ['-dark', { width: 1440, height: 900 }, 'dark'], ['-phone', { width: 390, height: 844 }, 'light']]) {
    const ctx = await browser.newContext({ viewport: vp })
    await ctx.addInitScript((t) => { localStorage.setItem('demo-tour-done', '1'); localStorage.setItem('theme', t) }, theme)
    const page = await ctx.newPage()
    for (const [file, path] of PAGES) {
      if (name === '-dark' && file !== 'dashboard' && file !== 'analytics') continue
      if (name === '-phone' && file !== 'dashboard' && file !== 'transactions') continue
      await page.goto(`http://localhost:${PORT}${path}`)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(800) // charts animate in
      await page.screenshot({ path: `${out}/${file}${name}.png` })
      console.log(`PASS ${file}${name}.png ${statSync(`${out}/${file}${name}.png`).size} bytes`)
    }
    await ctx.close()
  }
  await browser.close()
} finally { server.kill() }
