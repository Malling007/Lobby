const sdk = window.Lobby
const canvas = document.querySelector('canvas'),
  start = document.querySelector('button')
const c = canvas.getContext('2d')
let playing = false,
  score = 0,
  angle = 0,
  target = Math.PI,
  previous = 0
sdk?.init()
start.onclick = () => {
  score = angle = 0
  target = Math.PI
  playing = true
  start.hidden = true
  sdk?.startGame()
}
function tap() {
  if (!playing) return
  if (Math.cos(angle - target) > Math.cos(0.34)) {
    score++
    target = (target + 2.2 + Math.random() * 1.6) % (Math.PI * 2)
  } else {
    playing = false
    start.textContent = score + ' points. Play again'
    start.hidden = false
    sdk?.submitScore(score)
    sdk?.saveProgress({ lastScore: score })
    sdk?.endGame()
  }
}
canvas.addEventListener('pointerdown', tap)
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && playing && !e.repeat) {
    e.preventDefault()
    tap()
  }
})
document.addEventListener('visibilitychange', () => {
  if (playing) sdk?.setPlayingState(!document.hidden)
})
function draw(t) {
  if (playing) angle += Math.min(0.04, (t - previous) / 1000) * Math.min(6, 1.8 + score * 0.2)
  previous = t
  c.clearRect(0, 0, 960, 540)
  function arc(color, from, to) {
    c.strokeStyle = color
    c.lineWidth = 28
    c.beginPath()
    c.arc(480, 270, 180, from, to)
    c.stroke()
  }
  arc('#33333a', 0, 7)
  arc('#c6ff00', target - 0.34, target + 0.34)
  c.fillStyle = 'white'
  c.beginPath()
  c.arc(480 + 180 * Math.cos(angle), 270 + 180 * Math.sin(angle), 13, 0, 7)
  c.fill()
  if (playing) {
    c.font = 'bold 54px system-ui'
    c.textAlign = 'center'
    c.fillText(String(score), 480, 284)
    c.font = '24px system-ui'
    c.fillText('Tap in the green zone', 480, 509)
  }
  requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
