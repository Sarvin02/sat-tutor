import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig } from 'vite';

// After the build, list every file in dist/ and write that list into the service worker.
// That list is what the browser saves so the site opens with no internet.
function offlineFiles() {
  let outDir;
  return {
    name: 'offline-files',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const all = [];
      const walk = (dir) => {
        for (const name of readdirSync(dir)) {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) walk(path);
          else all.push(relative(outDir, path).replaceAll('\\', '/'));
        }
      };
      walk(outDir);
      all.sort();
      // The engine is 27 MB, so it is saved only once a student downloads the model.
      const runtime = all.filter((f) => f.startsWith('ort/'));
      // Browsers that support WebGPU all read woff2, so the older font formats are skipped.
      const app = all.filter((f) => !runtime.includes(f) && f !== 'sw.js' && !/\.(ttf|woff|map)$/.test(f));
      const fingerprint = (files) => {
        const hash = createHash('sha256');
        for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
        return hash.digest('hex').slice(0, 12);
      };

      const swPath = join(outDir, 'sw.js');
      const sw = readFileSync(swPath, 'utf8')
        .replace('__VERSION__', fingerprint([...app, ...runtime]))
        .replace('__RUNTIME_VERSION__', fingerprint(runtime))
        .replace("['__APP_FILES__']", JSON.stringify(['./', ...app]))
        .replace("['__RUNTIME_FILES__']", JSON.stringify(runtime));
      writeFileSync(swPath, sw);
    },
  };
}

// ONNX Runtime also points at its own copy of the engine, which Vite would bundle a second
// time. We serve it from public/ort/ instead, so drop the duplicate.
function dropDuplicateEngine() {
  return {
    name: 'drop-duplicate-engine',
    generateBundle(_, bundle) {
      for (const name of Object.keys(bundle)) if (name.endsWith('.wasm')) delete bundle[name];
    },
  };
}

// The commit the site is built from, shown in Settings and in tutor errors.
function buildId() {
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev'; // a copy of the code without its git history
  }
}

export default defineConfig({
  define: { __BUILD__: JSON.stringify(buildId()) },
  base: './', // relative links, so the site works from any folder, including GitHub Pages
  plugins: [offlineFiles()],
  worker: { format: 'es', plugins: () => [dropDuplicateEngine()] },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
