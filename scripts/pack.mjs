// Build an offline, self-contained, single HTML version in addition to the hosted game.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (f) => readFileSync('dist/' + f, 'utf8')
const uri = (f, t = 'image/webp') => 'data:' + t + ';base64,' + readFileSync('dist/' + f).toString('base64')
const html = read('index.html')
const js = read(html.match(/src="\/(assets\/[^"]+\.js)"/)[1])
const css = read(html.match(/href="\/(assets\/[^"]+\.css)"/)[1]).replace(
  /url\(["']?\/([^'")]+)["']?\)/g,
  (_, f) => {
    const ext = f.split('.').pop()
    return 'url(' + uri(f, ext === 'webp' ? 'image/webp' : 'font/' + ext) + ')'
  },
)
const boards = Array.from({ length: 5 }, (_, i) => uri('board' + i + '.webp'))
const notice = ['three', 'lucide', 'chess.js', '@fontsource/cinzel', '@fontsource/manrope']
  .map((n) => n + '\n' + readFileSync('node_modules/' + n + '/LICENSE', 'utf8'))
  .join('\n\n')
writeFileSync('dist/licenses.txt', notice)
const page = html
  .replace(/<link [^>]*(?:preload|stylesheet)[^>]*>/g, '')
  .replace(/<script type="module".*?<\/script>/, '')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '</body>',
    () =>
      '<script type="module">window.offlineBoards=' +
      JSON.stringify(boards) +
      ';window.offlineVanguard=' +
      JSON.stringify(uri('vanguard.glb', 'model/gltf-binary')) +
      ';\n' +
      js.replaceAll('</script', '<\\/script') +
      '</script><!--\n' +
      notice.replaceAll('--', '—') +
      '\n--></body>',
  )
writeFileSync('dist/Crownfall.html', page)
