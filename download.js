// Assemble the same portable HTML from the deployed files on demand.
async function read(url, binary=false) {
  const response = await fetch(url)
  if (!response.ok) throw Error(url)
  if (!binary) return response.text()
  const blob = await response.blob()
  return new Promise((resolve,reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
document.addEventListener('click',async event=>{
  const link = event.target.closest('a.download')
  if (!link) return
  event.preventDefault()
  if (link.ariaBusy === 'true') return
  link.ariaBusy = 'true'
  link.textContent = 'Preparing offline game…'
  try {
    const [html,js,rawCSS,notice] = await Promise.all(['index.html',document.querySelector('script[type=module]').src,document.querySelector('link[rel=stylesheet]').href,'licenses.txt'].map(u=>read(u)))
    const css=rawCSS.replaceAll('url(./','url(../assets/')
    const files = [...new Set([...css.matchAll(/url\(["']?\.\.\/([^"')]+)["']?\)/g)].map(m=>m[1]))]
    const data = {}
    await Promise.all([...files,...Array.from({length:5},(_,i)=>'board'+i+'.webp'),'vanguard.glb'].map(async file=>{
      const ext=file.split('.').pop()
      const mime=ext==='webp'?'image/webp':ext==='glb'?'model/gltf-binary':'font/'+ext
      data[file]='data:'+mime+';base64,'+await read(file,true)
    }))
    const style=css.replace(/url\(["']?\.\.\/([^"')]+)["']?\)/g,(_,file)=>'url('+data[file]+')')
    const boards=Array.from({length:5},(_,i)=>data['board'+i+'.webp'])
    const page=html.replace(/<link [^>]*(?:preload|stylesheet)[^>]*>/g,'').replace(/<script [^>]*><\/script>/g,'')
      .replace('</head>',()=>'<style>'+style+'</style></head>')
      .replace('</body>',()=>'<script type="module">window.offlineBoards='+JSON.stringify(boards)+';window.offlineVanguard='+JSON.stringify(data['vanguard.glb'])+';\n'+js.replaceAll('</script','<\\/script')+'</script><!--\n'+notice.replaceAll('--','—')+'\n--></body>')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([page],{type:'text/html'}))
    a.download='Crownfall.html'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    link.textContent='Download offline game (.html)'
  } catch {
    link.textContent='Download failed · Try again'
  } finally {link.ariaBusy='false'}
})
