import { privacy, privacyAvailable, track } from './analytics'
import * as T from 'three'
import { Chess } from 'chess.js'
import { loadVanguard } from './army'
import { inspectKnight } from './inspect'
import { board } from './board'
import { themes, boardUrl } from './finish'
import Rival from './worker.js?worker&inline'
import { createWorld } from './world'
import { unlock, sound } from './sound'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/manrope/latin-500.css'
import '@fontsource/manrope/latin-700.css'
import './style.css'
import {
  createIcons,
  Swords,
  Compass,
  BookOpen,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Trophy,
  UserRoundPen,
  Check,
  Crown,
  Timer,
  ArrowLeft,
  X,
  Users,
  Flag,
  Pause,
  Play,
  RotateCw,
  Footprints,
  Layers,
  Camera,
  Shield,
  MapPin,
  ScrollText,
  House,
  Box,
  Palette,
} from 'lucide'
const $ = (id) => document.getElementById(id)
const cv = $('scene'),
  ui = $('ui'),
  layer = $('overlay')
if (!cv.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' })) {
  ui.innerHTML =
    '<div class="panel notice"><h2>WebGL 2 required</h2><p>Enable graphics acceleration or open the game in a browser that supports WebGL 2.</p></div>'
  throw Error('WebGL2 unavailable')
}
const renderer = new T.WebGLRenderer({
  canvas: cv,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 0.83
const table = board(renderer, () => (dirty = true))
if (table.software) document.documentElement.classList.add('software')
const data = {
  avatar: 0,
  names: ['Ardan', 'Elara', 'Malik'],
  wins: [0, 0, 0],
  skin: 0,
  arena: 0,
  army: true,
  volume: 0.64,
  mute: false,
  short: matchMedia('(prefers-reduced-motion: reduce)').matches,
  hints: true,
  time: 10,
}
try {
  Object.assign(data, JSON.parse(localStorage.regalia || '{}'))
} catch {}
const save = () => {
  try {
    localStorage.regalia = JSON.stringify(data)
  } catch {}
}
const enemies = ['Bram', 'Queen Celia', 'King Aldric'],
  ranks = ['Beginner', 'Skilled', 'Expert'],
  count = () => data.wins.reduce((a, b) => a + b, 0)
const model = loadVanguard()
let viewer
let game = new Chess(),
  screen = 'home',
  firstFrame = 0,
  modal = '',
  level = 1,
  local = false,
  world,
  worldInfo,
  dirty = true,
  flipped = false,
  angle = 0
function resize() {
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      table.software && screen === 'play'
        ? Math.sqrt(540000 / (innerWidth * innerHeight))
        : innerWidth < 700
          ? 1.6
          : 2,
    ),
  )
  renderer.setSize(innerWidth, innerHeight, false)
  if (viewer) {
    viewer.resize()
    return
  }
  table.frameCamera(screen === 'play' ? 'play' : 'home', flipped, angle)
  dirty = true
}
function icons() {
  createIcons({
    icons: {
      Swords,
      Compass,
      BookOpen,
      Volume2,
      VolumeX,
      Settings,
      Maximize,
      Minimize,
      ChevronLeft,
      ChevronRight,
      ChevronDown,
      Trophy,
      UserRoundPen,
      Check,
      Crown,
      Timer,
      ArrowLeft,
      X,
      Users,
      Flag,
      Pause,
      Play,
      RotateCw,
      Footprints,
      Layers,
      Camera,
      Shield,
      MapPin,
      ScrollText,
      House,
      Box,
      Palette,
    },
    attrs: { 'stroke-width': 1.65 },
  })
}
const icon = (i) => '<i data-lucide="' + i + '"></i>'
const act = (id, text, cl = '', title = '') =>
  '<button data-do="' +
  id +
  '" class="' +
  cl +
  '" ' +
  (title ? 'title="' + title + '" aria-label="' + title + '"' : '') +
  (cl.split(' ').includes('chosen') ? ' aria-pressed="true"' : '') +
  '>' +
  text +
  '</button>'
const round = (id, i, title) => act(id, icon(i), 'round', title)
const face = (i) =>
  '<span class="face" style="background-position:' + (i % 3) * 50 + '% ' + (i > 2 ? 100 : 0) + '%"></span>'
const esc = (s) => s.replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';')
const name = () => esc(data.names[data.avatar])
const btn = (id, i, text, cl = '') => act(id, icon(i) + text, 'btn ' + cl)
const profile = () =>
  act(
    'profile',
    face(data.avatar) +
      '<span><strong>' +
      name() +
      '</strong><small>' +
      icon('trophy') +
      count() +
      (count() === 1 ? ' win' : ' wins') +
      '</small></span>' +
      icon('chevron-down'),
    'profile',
    'Choose character',
  )
const tools = () =>
  '<div class="tools">' +
  round('audio', data.mute ? 'volume-x' : 'volume-2', data.mute ? 'Unmute' : 'Mute') +
  round('settings', 'settings', 'Settings') +
  (document.fullscreenEnabled
    ? round('full', document.fullscreenElement ? 'minimize' : 'maximize', 'Fullscreen')
    : '') +
  '</div>'
const crest = `<svg class="sigil" viewBox="0 0 230 68" fill="currentColor" aria-hidden="true">
  <defs><path id="feathers" d="M88 25 84 33 44 22 16 6 51 17ZM88 36 91 43 62 35 42 24ZM92 46 97 53 76 47 61 38Z"/></defs>
  <use href="#feathers"/><use href="#feathers" transform="translate(230 0) scale(-1 1)"/>
  <path d="m115 1-5 8 5 7 5-7zM85 16l17 14 2-12 11 17 11-17 2 12 17-14-11 26q-19-6-38 0zM97 45q18-5 36 0l-1 4q-17-4-34 0zM106 51l9 15 9-15-9 5z"/>
  <path d="m2 7 22 16 33 15M228 7l-22 16-33 15" fill="none" stroke="currentColor" stroke-width=".9"/>
</svg>`
const arenas = ['Royal Citadel', 'Wildflower Vale', 'Throne Hall', 'Sunspire Colosseum']
const armies = ['Classic Pieces', 'Living Army']
function home() {
  screen = 'home'
  document.body.className = 'home'
  cv.style.cursor = ''
  ui.innerHTML =
    '<header>' +
    profile() +
    tools() +
    '</header><section class="legend">' +
    crest +
    '<h1>Crownfall<span><b></b>Battle Chess<b></b></span></h1><div class="actions">' +
    btn('setup', 'swords', 'Start Duel', 'gold') +
    btn('world', 'compass', 'Explore Castle') +
    btn('guide', 'book-open', 'How to Play', 'link') +
    '</div></section>' +
    act('inspect', icon('box') + 'Inspect Knight' + icon('chevron-right'), 'inspect-button')
  icons()
}
async function openViewer() {
  const ready = await model
  if (screen !== 'home' || modal || viewer) return
  if (!ready) return flash('Knight model unavailable. Reload to try again.')
  screen = 'inspect'
  document.body.className = 'inspect'
  ui.replaceChildren()
  viewer = inspectKnight(renderer, closeViewer, table.environment)
  resize()
}
function closeViewer() {
  viewer?.dispose()
  viewer = null
  home()
  resize()
  ui.querySelector('[data-do=inspect]')?.focus({ preventScroll: true })
}
let human = 'w',
  entry = '',
  draft,
  limit,
  selected = '',
  options = [],
  pending = null,
  last = null,
  over = null
let worker,
  reply,
  replyAfter,
  seed,
  clocks,
  stamp,
  flashTimer,
  position,
  near = -1
const keys = new Set()
const side = (c) => (c === 'w' ? 'White' : 'Black')
const other = (c) => (c === 'w' ? 'b' : 'w')
const isAI = () => !local && game.turn() !== human
const clockText = (t) =>
  Math.floor(Math.ceil(t / 1000) / 60)
    .toString()
    .padStart(2, '0') +
  ':' +
  (Math.ceil(t / 1000) % 60).toString().padStart(2, '0')
const shortLabel = (s) => '<div class="caps">' + s + '</div>'
function flash(msg) {
  clearTimeout(flashTimer)
  $('flash').textContent = msg
  $('flash').className = 'show'
  flashTimer = setTimeout(() => ($('flash').className = ''), 1300)
}
function dialog(kind, title, body, required = false) {
  const scroll = modal === kind ? layer.firstElementChild.scrollTop : 0
  modal = kind
  ui.inert = true
  keys.clear()
  world?.input(0, 0)
  layer.innerHTML =
    '<div class="panel ' +
    kind +
    '" role="dialog" aria-modal="true" aria-labelledby="title">' +
    (required ? '' : round('close', 'x', 'Close')) +
    '<h2 id="title">' +
    title +
    '</h2><div class="separator"><b></b>✧<b></b></div>' +
    body +
    '</div>'
  icons()
  layer.firstElementChild.scrollTop = scroll
}
function clearModal() {
  ui.inert = false
  modal = ''
  layer.innerHTML = ''
  stamp = performance.now()
}
function close() {
  if (modal === 'result' || modal === 'promote') return
  if (modal === 'settings' && screen === 'play') {
    pause()
    return
  }
  clearModal()
}
function settings() {
  dialog(
    'settings',
    'Settings',
    '<label class="option">Sound volume<input type="range" id="volume" min="0" max="100" value="' +
      (data.mute ? 0 : 100 * data.volume) +
      '"></label>' +
      ['hints', 'short']
        .map((k, i) =>
          act(
            'toggle-' + k,
            (i ? 'Quick moves' : 'Show legal moves') +
              '<span class="toggle ' +
              (data[k] ? 'on' : '') +
              '"></span>',
            'option' + (data[k] ? ' chosen' : ''),
          ),
        )
        .join('') +
      '<p class="note">Quick moves shorten animations and skip battle scenes. Settings are saved on this device.</p>' +
      (privacyAvailable() ? act('privacy', 'Analytics preferences', 'option') : '') +
      (import.meta.env.PROD && !window.offlineBoards
        ? '<a class="download" href="./Crownfall.html" download>Download offline game (.html)</a>'
        : '') +
      btn('close', 'check', 'Done', 'gold'),
  )
  $('volume').oninput = (e) => {
    data.volume = e.target.value / 100
    data.mute = !data.volume
    unlock(data.volume)
    save()
    refreshHeader()
  }
  $('volume').onchange = () => sound('select')
}
function characters(index = data.avatar) {
  draft = index
  dialog(
    'profile',
    'Choose Character',
    '<div class="choices people">' +
      ['Knight', 'Archer', 'Prince']
        .map((label, i) => act('avatar-' + i, face(i) + label, i === draft ? 'chosen' : ''))
        .join('') +
      '</div><label class="field">Character name<input id="hero" maxlength="14" autocomplete="off" value="' +
      esc(data.names[draft]) +
      '"></label>' +
      btn('save', 'check', 'Choose Character', 'gold'),
  )
  $('hero').onkeydown = (e) => {
    if (e.key === 'Enter') action('save')
  }
}
function guide() {
  dialog(
    'guide',
    'How to Play',
    '<div class="help"><h3>Choose your duel</h3><p>Play a computer opponent or take turns on one device. Pick an arena, board and set of pieces before you start.</p>' +
      '<h3>Explore the castle</h3><p>Use WASD, the arrow keys or a tap on the ground to move. Select a rival’s name to walk over, then choose Challenge or press E. Each win against a rival earns a trophy.</p>' +
      '<h3>Meet the Living Army</h3><p>The shield bearer is a pawn. The sentinel with a hammer is a rook. The mounted lancer is a knight, and the cleric in a tall mitre is a bishop. The queen carries a star staff. The king wears a crown and wields a sword.</p>' +
      '<h3>Move your pieces</h3><p>White moves first. Select a piece to see its name and square. Choose its destination or drag it into place. Green dots mark legal moves. Red rings mark captures. Tap or press Escape to skip a battle scene.</p>' +
      '<p>Move your king two squares to castle. Pawn promotion and en passant are available. In check, you must protect your king. If no move gets the king out of check, it’s checkmate.</p>' +
      '<h3>Time and draws</h3><p>Each player has a separate clock with no increment. Clocks stop during animations. Running out of time loses the game unless your opponent has only a king. Stalemate, insufficient material, threefold repetition and the 50-move rule end the game in a draw.</p></div>' +
      btn('close', 'check', 'Got it', 'gold'),
  )
}
function skins() {
  dialog(
    'skins',
    'Board Theme',
    '<div class="list">' +
      themes
        .map(([n], i) =>
          act(
            'skin-' + i,
            '<span class="sample" style="background-image:url(' +
              boardUrl(i) +
              ')"></span>' +
              n +
              (i === data.skin ? icon('check') : ''),
            i === data.skin ? 'chosen' : '',
          ),
        )
        .join('') +
      '</div>',
  )
}
const choices = (list, fn, id, active) =>
  '<div class="choices">' +
  list.map((v, i) => act(id + '-' + v, fn(v, i), v === active ? 'chosen' : '')).join('') +
  '</div>'
function arenaCards() {
  return (
    '<div class="arenaCards">' +
    arenas
      .map((n, i) =>
        act(
          'arena-' + i,
          '<span>' + n + '</span>' + (i === data.arena ? icon('check') : ''),
          'arenaCard arena-' + i + (i === data.arena ? ' chosen' : ''),
        ),
      )
      .join('') +
    '</div>'
  )
}
function armyChoices() {
  return choices([1, 0], (v) => icon(v ? 'swords' : 'crown') + armies[v], 'army', +data.army)
}
function setup() {
  const explore = screen === 'world'
  const opponents = explore
    ? '<div class="challenger">' + face(3 + level) + shortLabel(ranks[level]) + '</div>'
    : choices(
        [0, 1],
        (n) => icon(n ? 'users' : 'shield') + (n ? 'Two Players' : 'Play vs AI'),
        'mode',
        +local,
      ) +
      (local
        ? '<p class="note">Take turns on this device. White moves first.</p>'
        : '<div class="choices people">' +
          enemies
            .map((n, i) =>
              act(
                'enemy-' + i,
                face(3 + i) + '<b>' + n + '</b><small>' + ranks[i] + '</small>',
                level === i ? 'chosen' : '',
              ),
            )
            .join('') +
          '</div>')
  const timing =
    shortLabel('Time per player') +
    choices([3, 5, 10, 15], (v) => v + ' min', 'time', data.time) +
    (local
      ? ''
      : shortLabel('Play as') +
        choices(['w', 'b'], (v) => '<i class="stone ' + v + '"></i>' + side(v), 'side', human))
  const setting =
    shortLabel('Arena') +
    arenaCards() +
    shortLabel('Pieces') +
    armyChoices() +
    '<div class="setupskin">' +
    round('prev', 'chevron-left', 'Previous board') +
    '<span class="sample" style="background-image:url(' +
    boardUrl(data.skin) +
    ')"></span>' +
    themes[data.skin][0] +
    round('next', 'chevron-right', 'Next board') +
    '</div>'
  dialog(
    'setup',
    explore ? 'Challenge ' + enemies[level] : 'Set Up Duel',
    '<div class="duel"><section>' +
      opponents +
      timing +
      '</section><section>' +
      setting +
      '</section></div>' +
      btn('start', 'swords', 'Start Duel', 'gold'),
  )
}
function syncTable() {
  $('landscape').className = 'arena-' + data.arena
  table.sync(game, data.skin, data.army, data.arena)
  dirty = true
}
function changeLook(key, value) {
  data[key] = value
  save()
  if (modal === 'setup') setup()
  else clearModal()
}
function changeSkin(i) {
  changeLook('skin', (i + themes.length) % themes.length)
}
function refreshHeader() {
  if (screen === 'home') home()
  if (screen === 'world') {
    $('worldtools').innerHTML = tools()
    icons()
  }
}
function exitWorld() {
  if (!world) return
  position = worldInfo?.position
  world.dispose()
  world = null
  keys.clear()
  near = -1
}
function explore() {
  clearModal()
  exitWorld()
  local = false
  screen = 'world'
  document.body.className = 'world'
  ui.innerHTML =
    '<header>' +
    btn('home', 'arrow-left', 'Back') +
    '<div id="worldtools">' +
    tools() +
    '</div></header><div class="location">' +
    shortLabel('Castle Courtyard') +
    'Approach a rival to duel</div>' +
    enemies
      .map((e, i) =>
        act(
          'npc-' + i,
          '<span>' + (data.wins[i] ? icon('trophy') : '') + e + '</span><small>' + ranks[i] + '</small>',
          'tag',
        ),
      )
      .join('') +
    '<div id="prompt"></div>'
  icons()
  world = createWorld(renderer, data.avatar, position)
  worldInfo = null
  near = -2
}
function updateWorld(dt, t) {
  world.input(+key('d', 'arrowright') - key('a', 'arrowleft'), +key('s', 'arrowdown') - key('w', 'arrowup'))
  worldInfo = world.frame(modal ? 0 : dt, t)
  worldInfo.labels.forEach(({ x, y, visible }, i) => {
    const el = ui.querySelector('[data-do=npc-' + i + ']'),
      w = innerWidth < 520 ? 52 : 78
    el.style.left = Math.min(innerWidth - w, Math.max(x, w)) + 'px'
    el.style.top = y + 'px'
    el.style.visibility = visible && y > (innerHeight < 530 ? 52 : 110) ? 'visible' : 'hidden'
  })
  if (worldInfo.near !== near) {
    near = worldInfo.near
    $('prompt').innerHTML =
      near < 0
        ? '<span>Tap to walk or use WASD</span>'
        : btn('challenge', 'swords', 'Challenge ' + enemies[near], 'gold')
    icons()
  }
}
function challenge() {
  if (near < 0) return
  level = near
  setup()
}
function lobby() {
  exitWorld()
  clearModal()
  stopAI()
  flipped = false
  angle = 0
  game = new Chess()
  $('flash').className = ''
  over = null
  home()
  resize()
}
function stopAI() {
  worker?.terminate()
  worker = null
  reply = null
}
async function start() {
  const original = layer.firstElementChild
  if (data.army) {
    const ready = await model
    if (layer.firstElementChild !== original) return
    if (!ready) flash('Knight model unavailable. Using the reserve guard.')
  }
  if (screen !== 'play') entry = screen
  clearModal()
  exitWorld()
  stopAI()
  save()
  screen = 'play'
  document.body.className = 'play'
  cv.style.cursor = 'auto'
  over = null
  last = null
  selected = ''
  options = []
  pending = null
  game = new Chess()
  flipped = !local && human === 'b'
  angle = 0
  limit = data.time * 60000
  clocks = { w: limit, b: limit }
  seed = crypto.getRandomValues(new Uint32Array(1))[0]
  resize()
  syncTable()
  hud()
  track('match_start', {
    arena: arenas[data.arena],
    board_skin: themes[data.skin][0],
    piece_set: armies[Number(data.army)],
    match_mode: local ? 'local' : 'computer',
    minutes_per_side: data.time,
  })
  sound('start')
  // Give the player the full time control, even when compiling shaders or
  // decoding a new board takes longer than a frame on this device.
  firstFrame = 2
  stamp = performance.now()
  think()
}
function think() {
  if (!isAI() || over) return
  replyAfter = performance.now() + (game.inCheck() ? 1170 : 610)
  if (!worker) {
    worker = new Rival()
    worker.onmessage = (e) => (reply = e.data)
    worker.onerror = () => {
      stopAI()
      reply = game.moves({ verbose: true })[0]
      flash('AI switched to basic play')
    }
  }
  worker.postMessage([game.fen(), level, seed + game.moveNumber()])
}
const roles = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' }
function turnStatus() {
  if (over) return over.reason
  const prefix = game.inCheck() ? 'Check! · ' : ''
  const piece = selected && game.get(selected)
  if (piece) return prefix + side(piece.color) + ' ' + roles[piece.type] + ' · ' + selected
  return prefix + (isAI() ? 'Opponent is thinking…' : local ? side(game.turn()) + ' to move' : 'Your move')
}
function hud() {
  const who = (c) => (local ? side(c) : c === human ? name() : enemies[level])
  const player = (c) =>
    '<div class="player ' +
    (game.turn() === c ? 'active' : '') +
    '" id="p' +
    c +
    '">' +
    (local ? '<i class="stone ' + c + '"></i>' : face(c === human ? data.avatar : 3 + level)) +
    '<div><strong>' +
    who(c) +
    '</strong><small>' +
    (local ? 'Player ' + (c === 'w' ? 1 : 2) : side(c)) +
    '</small></div><time id="t' +
    c +
    '">' +
    clockText(clocks[c]) +
    '</time></div>'
  const hist = game.history()
  let rows = ''
  for (let i = 0; i < hist.length; i += 2)
    rows +=
      '<div><small>' +
      (i / 2 + 1) +
      '.</small><span>' +
      hist[i] +
      '</span><span>' +
      (hist[i + 1] || '') +
      '</span></div>'
  ui.innerHTML =
    '<aside class="match">' +
    shortLabel(arenas[data.arena]) +
    player(flipped ? 'w' : 'b') +
    '<div id="turn" role="status" class="state ' +
    (game.inCheck() ? 'danger' : '') +
    '">' +
    turnStatus() +
    '</div><div id="history">' +
    (rows || '<em>No moves yet</em>') +
    '</div>' +
    player(flipped ? 'b' : 'w') +
    '<div class="controls">' +
    round('camera', 'camera', 'Change camera angle') +
    round('rotate', 'rotate-cw', 'Flip board') +
    round('history', 'scroll-text', 'Move history') +
    round('pause', over ? 'trophy' : 'pause', over ? 'Duel result' : 'Pause') +
    '</div></aside>'
  icons()
  $('history').scrollTop = $('history').scrollHeight
}
function mark() {
  table.mark({
    last,
    selected,
    moves: data.hints ? options.map((m) => m.to) : [],
    check: game.inCheck()
      ? game
          .board()
          .flat()
          .find((p) => p?.type === 'k' && p.color === game.turn()).square
      : '',
  })
  dirty = true
}
function tap(s) {
  if (over || modal || screen !== 'play' || table.moving || isAI()) return
  const m = options.find((move) => move.to === s)
  if (m) {
    if (m.promotion) {
      pending = m
      dialog(
        'promote',
        'Promote Pawn',
        choices(['q', 'r', 'b', 'n'], (_, i) => ['Queen', 'Rook', 'Bishop', 'Knight'][i], 'promote', ''),
        true,
      )
    } else makeMove(m)
    return
  }
  selected = s && s !== selected && game.get(s)?.color === game.turn() ? s : ''
  options = selected ? game.moves({ verbose: true, square: selected }) : []
  if (selected) sound('select')
  $('turn').textContent = turnStatus()
  mark()
}
function makeMove(m) {
  if (!tickClock(performance.now())) return
  if (modal === 'promote') clearModal()
  selected = ''
  options = []
  pending = null
  reply = null
  firstFrame = 0
  last = game.move({ from: m.from, to: m.to, promotion: m.promotion })
  if (last.piece === 'n') sound('jump')
  table.move(last, game, data.short, () => {
    sound(last.captured ? 'capture' : 'move')
    if (game.isCheckmate()) return end(other(game.turn()), 'Checkmate')
    if (game.isDraw())
      return end(
        null,
        game.isStalemate()
          ? 'Stalemate'
          : game.isThreefoldRepetition()
            ? 'Threefold repetition'
            : game.isInsufficientMaterial()
              ? 'Insufficient material'
              : '50-move rule',
      )
    if (game.inCheck()) {
      sound('check')
      flash('Check!')
    }
    hud()
    mark()
    stamp = performance.now()
    think()
  })
  dirty = true
}
function tickClock(now) {
  if (over || table.moving || (modal && modal !== 'promote')) return false
  if (firstFrame) return true
  const c = game.turn()
  clocks[c] = Math.max(0, clocks[c] - Math.max(0, now - stamp))
  stamp = now
  const el = $('t' + c),
    txt = clockText(clocks[c])
  if (el.textContent !== txt) {
    el.textContent = txt
    el.classList.toggle('danger', clocks[c] < 30000)
  }
  if (!clocks[c]) {
    const rival = other(c)
    const force = game
      .board()
      .flat()
      .filter((p) => p?.color === rival && p.type !== 'k')
    end(force.length ? rival : null, 'Time expired')
    return false
  }
  return true
}
function end(winner, reason) {
  stopAI()
  clearModal()
  over = { winner, reason }
  track('match_end', { result: reason, winning_side: winner || 'draw', plies: game.history().length })
  hud()
  mark()
  if (winner && !local && winner === human) {
    data.wins[level]++
    save()
  }
  sound(!winner ? 'draw' : winner === human || local ? 'win' : 'loss')
  flash(reason)
  setTimeout(
    () => {
      if (over && screen === 'play') result()
    },
    data.short ? 150 : 1250,
  )
}
function result() {
  const { winner, reason } = over
  const title = !winner ? 'Draw' : local ? side(winner) + ' Wins' : winner === human ? 'Victory' : 'Defeat'
  dialog(
    'result',
    title,
    shortLabel(reason) +
      '<p class="note">' +
      game.history().length +
      (game.history().length === 1 ? ' move · ' : ' moves · ') +
      data.time +
      ' min per player</p>' +
      btn('start', 'rotate-cw', 'Play Again', 'gold') +
      btn('review', 'scroll-text', 'Review Board') +
      exitButton(),
    true,
  )
}
function exitButton() {
  return btn(
    'exit',
    entry === 'world' ? 'compass' : 'house',
    entry === 'world' ? 'Return to Castle' : 'Main Menu',
    'link',
  )
}
function pause() {
  if (over) {
    result()
    return
  }
  dialog(
    'pause',
    'Duel Paused',
    btn('close', 'play', 'Resume', 'gold') +
      btn('settings', 'settings', 'Settings') +
      btn('resign', 'flag', 'Resign') +
      exitButton(),
  )
}
function action(id) {
  const [cmd, arg] = id.split('-'),
    i = +arg
  if (screen === 'play' && table.moving) return
  switch (cmd) {
    case 'inspect':
      openViewer()
      break
    case 'profile':
      characters()
      break
    case 'avatar':
      characters(i)
      break
    case 'save':
      data.avatar = draft
      data.names[draft] = $('hero').value.trim() || data.names[draft]
      save()
      clearModal()
      home()
      break
    case 'world':
      explore()
      break
    case 'home':
      lobby()
      break
    case 'npc':
      if (i === near) challenge()
      else {
        const l = worldInfo.labels[i]
        world.target(l.x, l.y)
      }
      break
    case 'challenge':
      challenge()
      break
    case 'arena':
      changeLook('arena', i)
      break
    case 'army':
      changeLook('army', !!i)
      break
    case 'prev':
      changeSkin(data.skin - 1)
      break
    case 'next':
      changeSkin(data.skin + 1)
      break
    case 'skin':
      changeSkin(i)
      break
    case 'guide':
      guide()
      break
    case 'audio':
      data.mute = !data.mute
      if (!data.volume) data.volume = 0.65
      save()
      unlock(data.mute ? 0 : data.volume)
      refreshHeader()
      break
    case 'privacy':
      privacy()
      break
    case 'settings':
      settings()
      break
    case 'full':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => flash('Fullscreen unavailable'))
      break
    case 'toggle':
      data[arg] = !data[arg]
      save()
      settings()
      if (screen === 'play') mark()
      break
    case 'setup':
      setup()
      break
    case 'mode':
      local = !!i
      setup()
      break
    case 'time':
      data.time = i
      setup()
      break
    case 'enemy':
      level = i
      setup()
      break
    case 'side':
      human = arg
      setup()
      break
    case 'start':
      start()
      break
    case 'promote':
      makeMove({ from: pending.from, to: pending.to, promotion: arg })
      break
    case 'history':
      dialog(
        'history',
        'Move History',
        '<div class="logs">' + $('history').innerHTML + '</div>' + btn('close', 'check', 'Back', 'gold'),
      )
      layer.querySelector('.logs').scrollTop = 100000
      break
    case 'camera':
      angle = (angle + 1) % 3
      resize()
      break
    case 'rotate':
      flipped = !flipped
      resize()
      hud()
      break
    case 'pause':
      if (!table.moving) pause()
      break
    case 'resign':
      dialog(
        'resign',
        'Resign?',
        '<p class="note">This will end the duel in a loss for ' +
          side(local ? game.turn() : human) +
          '.</p>' +
          btn('giveup', 'flag', 'Resign', 'gold') +
          btn('pause', 'arrow-left', 'Cancel'),
      )
      break
    case 'giveup':
      end(other(local ? game.turn() : human), 'Resignation')
      break
    case 'review':
      clearModal()
      break
    case 'exit':
      if (over) leave()
      else
        dialog(
          'exit',
          'Leave Duel?',
          '<p class="note">Your current game will be lost.</p>' +
            btn('leave', 'check', 'Leave Duel', 'gold') +
            btn('pause', 'arrow-left', 'Cancel'),
        )
      break
    case 'leave':
      leave()
      break
    case 'close':
      close()
      break
  }
}
function leave() {
  lobby()
  if (entry === 'world') explore()
}
function key(a, b) {
  return keys.has(a) || keys.has(b)
}
$('skip').onclick = () => table.skip()
addEventListener('pointerdown', () => unlock(data.mute ? 0 : data.volume))
addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]')
  if (el && (!modal || layer.contains(el))) {
    unlock(data.mute ? 0 : data.volume)
    if (el.dataset.do !== 'start') sound('select')
    action(el.dataset.do)
  } else if (e.target === layer) close()
})
let down
cv.onpointerdown = (e) => {
  if (document.body.classList.contains('cinematic')) return table.skip()
  if (modal || e.button !== 0 || table.moving || (screen === 'play' && isAI())) return
  cv.setPointerCapture(e.pointerId)
  down = {
    x: e.clientX,
    y: e.clientY,
    at: e.clientX,
    s: screen === 'play' ? table.pick(e.clientX, e.clientY) : null,
  }
}
cv.onpointermove = (e) => {
  if (modal || table.moving) return
  if (screen === 'play' && !over && !isAI()) {
    const s = table.pick(e.clientX, e.clientY)
    if (
      down &&
      down.s !== selected &&
      game.get(down.s)?.color === game.turn() &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6
    )
      tap(down.s)
    table.hover(s)
    cv.style.cursor = s ? 'pointer' : 'auto'
  }
}
cv.onpointerup = (e) => {
  if (!down) return
  const { clientX: x, clientY: y } = e
  if (screen === 'world') world.target(x, y)
  if (screen === 'play') {
    tap(table.pick(x, y))
    if (e.pointerType !== 'mouse') table.hover('')
  }
  down = null
}
cv.onpointercancel = () => {
  down = null
}
cv.onpointerleave = () => {
  table.hover('')
}
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase()
  if (e.repeat) return
  if (viewer) {
    if (k === 'escape') closeViewer()
    return
  }
  if (k === 'escape') {
    if (document.body.classList.contains('cinematic')) table.skip()
    else if (modal) close()
    else if (screen === 'play' && !table.moving) pause()
    else if (screen === 'world') lobby()
  } else if (!modal) {
    keys.add(k)
    if (screen === 'world' && k === 'e') challenge()
  }
})
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
addEventListener('blur', () => {
  keys.clear()
  down = null
})
addEventListener('resize', resize)
addEventListener('fullscreenchange', refreshHeader)
$('specks').innerHTML = Array.from(
  { length: 47 },
  (_, i) =>
    '<b style="left:' +
    ((i * 67.13) % 100) +
    '%;top:' +
    (32 + ((i * 17.2) % 70)) +
    '%;width:' +
    (1 + (i % 3) * 0.6) +
    'px;aspect-ratio:1;animation-delay:-' +
    ((i * 1.372) % 9) +
    's"></b>',
).join('')
resize()
home()
let prev = performance.now()
function tick() {
  const now = performance.now(),
    dt = (now - prev) / 1000
  prev = now
  if (viewer) viewer.update(now)
  else if (world) {
    if (!modal || dirty) {
      updateWorld(dt, now / 1000)
      dirty = false
    }
  } else if (screen === 'play') {
    if (screen === 'play' && firstFrame && table.ready) {
      stamp = now
      firstFrame--
    }
    if (screen === 'play' && tickClock(now) && !firstFrame && reply && now > replyAfter) makeMove(reply)
    if (dirty || (table.active && !modal)) {
      dirty = false
      table.update(now)
    }
  }
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
if (import.meta.env.DEV) {
  window.probe = {
    point: table.project,
    read: () => ({
      screen,
      modal,
      near,
      arena: data.arena,
      army: data.army,
      skin: data.skin,
      history: game.history(),
      fen: game.fen(),
      clocks,
      over,
      moving: table.moving,
      vanguard: table.vanguard,
      info: { ...renderer.info.render, ...renderer.info.memory },
    }),
    set: (fen, ms) => {
      stopAI()
      clearModal()
      game.load(fen)
      firstFrame = 0
      if (ms) clocks[game.turn()] = ms
      over = null
      selected = ''
      options = []
      last = null
      syncTable()
      hud()
      mark()
      stamp = performance.now()
      think()
    },
  }
}
