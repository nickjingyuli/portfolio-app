// In addition to the hosted bundle, make a preview that works from file://.
import { build } from 'vite'
import { Script } from 'node:vm'
import { readFile, writeFile } from 'node:fs/promises'

import { compressDistrict } from './pack.mjs'

const input = await readFile('models/district.glb')
const model = Buffer.from(await compressDistrict(input))
console.log(`District mesh: ${input.length} → ${model.length} bytes`)
// Give the hosted version a separately cacheable, content-hashed model.
// The offline version below replaces its URL with the same bytes inline.
const { output } = await build({
  base: './',
  plugins: [
    {
      name: 'pack-district',
      enforce: 'pre',
      load(id) {
        if (!id.endsWith('/models/district.glb?url')) return null
        const ref = this.emitFile({ type: 'asset', name: 'district.bin', source: model })
        return `export default import.meta.ROLLUP_FILE_URL_${ref}`
      },
      resolveFileUrl({ fileName }) {
        if (fileName.endsWith('.bin')) return JSON.stringify('./' + fileName)
      },
    },
  ],
})
const mesh = output.find((item) => item.fileName.endsWith('.bin'))
if (!mesh || !Buffer.from(mesh.source).equals(model)) throw new Error('Missing compressed model')
const entry = output.find((item) => item.isEntry)
const css = output.find((item) => item.fileName.endsWith('.css'))
const html = await readFile('dist/index.html', 'utf8')
if (!entry || entry.imports.length || entry.dynamicImports.length || !css)
  throw new Error('Expected one self-contained script and stylesheet')
// A classic inline script at the end of body avoids stale HTML proxy modules
// when previewing a rebuilt, otherwise untracked dist file through Vite.
const script =
  '(() => { "use strict";\n' +
  entry.code.replace(
    './' + mesh.fileName,
    'data:application/octet-stream;base64,' + model.toString('base64'),
  ) +
  '\n})();'
new Script(script)
const preview = html
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css.source + '</style>')
  .replace(/<script type="module"[^>]+><\/script>/, '')
  .replace(
    '</body>',
    () => '<script>' + script.replaceAll('</script', '<\\/script') + '</script></body>',
  )

if (
  /<(?:link|script)[^>]+(?:src|href)="[^"]*assets\//.test(preview) ||
  !preview.includes(model.toString('base64'))
) {
  throw new Error('Offline preview is missing embedded assets')
}
await writeFile('dist/Chicago-2089.html', preview)
