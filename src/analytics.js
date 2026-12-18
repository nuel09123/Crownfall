// Only the hosted production game can load the Google tag.
let id = '',
  enabled = false,
  loaded = false
const key = 'crownfall.analytics.v1'
function tag() {
  window.dataLayer.push(arguments)
}

function choose(allow) {
  enabled = allow
  try {
    localStorage.setItem(key, allow ? 'yes' : 'no')
  } catch {}
  window['ga-disable-' + id] = !allow
  if (!allow) {
    if (loaded) {
      tag('consent', 'update', { analytics_storage: 'denied' })
      for (const name of document.cookie.split(';').map((x) => x.trim().split('=')[0])) {
        if (name.startsWith('crownfall_')) document.cookie = name + '=; Max-Age=0; Path=/'
      }
    }
    return
  }
  if (!loaded) {
    loaded = true
    window.dataLayer ||= []
    tag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    tag('js', new Date())
    tag('config', id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_prefix: 'crownfall',
      cookie_domain: 'none',
      cookie_path: '/',
      page_location: location.origin + location.pathname,
      page_referrer: '',
    })
    const script = document.createElement('script')
    script.async = true
    script.referrerPolicy = 'no-referrer'
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
    document.head.append(script)
  } else tag('consent', 'update', { analytics_storage: 'granted' })
  tag('event', 'page_view', { send_to: id })
}

export function privacy() {
  if (!id || document.getElementById('privacy')) return
  const box = document.createElement('dialog')
  box.id = 'privacy'
  box.setAttribute('aria-labelledby', 'privacy-title')
  box.style.cssText =
    'margin:auto;background:#10141b;color:#fff1cf;border:1px solid #c69d58;padding:22px;width:min(90vw,425px);line-height:1.5;pointer-events:auto'
  box.innerHTML =
    '<h3 id="privacy-title">Optional analytics</h3><p style="margin:14px 0">Allow Google Analytics cookies to measure visits, device type, approximate location and matches? We never send your player name. Change your choice in Settings at any time.</p><div style="display:flex;gap:12px"><button type="button">Decline</button><button type="button">Allow</button></div>'
  function finish(value) {
    box.close()
    box.remove()
    choose(value)
  }
  box.querySelectorAll('button').forEach((button, i) => {
    button.style.cssText = 'flex:1;padding:10px;border:1px solid #c69d58;color:#fff1cf'
    button.onclick = () => finish(i === 1)
  })
  box.oncancel = (e) => {
    e.preventDefault()
    finish(enabled)
  }
  box.onkeydown = (e) => e.stopPropagation()
  document.body.append(box)
  box.showModal()
}
export function privacyAvailable() {
  return !!id
}
export function track(name, params) {
  if (enabled) tag('event', name, { ...params, send_to: id })
}
if (
  import.meta.env.PROD &&
  !window.offlineBoards &&
  location.protocol === 'https:' &&
  location.hostname === 'nuel09123.github.io' &&
  location.pathname.startsWith('/Crownfall/') &&
  !navigator.globalPrivacyControl &&
  navigator.doNotTrack !== '1'
) {
  fetch('./analytics.json', { cache: 'no-store' })
    .then((r) => r.json())
    .then((config) => {
      if (!/^G-[A-Z0-9]{6,16}$/.test(config.measurementId)) return
      id = config.measurementId
      let choice
      try {
        choice = localStorage.getItem(key)
      } catch {}
      if (choice === 'yes') choose(true)
      else if (choice !== 'no' && document.body.classList.contains('home')) privacy()
    })
    .catch(() => {})
}
