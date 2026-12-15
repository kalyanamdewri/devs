/** Exercises the full production stage, controller, contacts and camera with
 * deterministic keyboard input. Run alongside the Vite server on port 5178. */
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { launchOptions } from './renderer.mjs'

const destination = 'output/playwright/scratch'
await mkdir(destination, { recursive: true })
const browser = await chromium.launch(launchOptions)
const base = 'http://127.0.0.1:5178'
const viewport = { width: 1320, height: 825 }
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.route(base + '/visitor-stage', route => route.fulfill({
    contentType: 'text/html',
    body: '<!DOCTYPE html><title>Visitor motion</title><style>body{margin:0;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style>',
  }))
  await page.goto(base + '/visitor-stage')
  const report = await page.evaluate(async () => {
    const src = '/src/player/visitor.ts'
    const module = (await (await fetch(src)).text()).match(/from ["']([^"']*three(?:\.module)?\.js[^"']*)["']/)
    if (!module) throw new Error('Three import was not resolved by the dev server')
    const T = await import(module[1])
    const { initRapier, dt } = await import('/src/player/physics.ts')
    const { Journey, still } = await import('/src/systems/journey.ts')
    const { Stage } = await import('/src/visual/stage.ts')
    await initRapier()
    const r = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })
    document.body.append(r.domElement)
    const j = new Journey()
    j.third = true
    const stage = new Stage(r, j)
    const missing = await stage.ready
    const preset = 'Cinematic'
    stage.resize(innerWidth, innerHeight, preset)
    const box = r.domElement.getBoundingClientRect()
    if (box.width !== innerWidth || box.height !== innerHeight)
      throw new Error('Review surface size does not match viewport')
    const { root, feet } = stage.visitor
    let body
    root.traverse(m => { if (m.isSkinnedMesh) body = m })
    const { signature, occlusion } = body.geometry.userData
    if (!occlusion) throw new Error('Missing studio ambient field')
    const gl = r.getContext()
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const device = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    window.advance = ({ ticks, key = {}, view }) => {
      for (let i = 0; i < ticks; ++i) {
        j.step({ ...still, ...key })
        stage.walk(dt)
      }
      if (view) {
        const c = stage.camera
        c.position.set(...view.slice(0, 3)).applyAxisAngle(new T.Vector3(0, 1, 0), j.yaw).add(j.pos)
        c.lookAt(j.pos.x, j.pos.y + view[3], j.pos.z)
        c.fov = view[4]
        c.updateProjectionMatrix()
        c.updateMatrixWorld()
        stage.render(true, undefined, true)
      }
      if (!root.visible) throw new Error('Avatar not visible during study')
      const { speed, strafe, turn, yaw, time, distance, gaitPhase, pos } = j
      return {
        time, speed, strafe, turn, yaw, distance, gaitPhase,
        position: [pos.x, pos.y, pos.z], camera: stage.camera.position.toArray(), fov: stage.camera.fov,
        feet: { left: feet.left.toArray(), right: feet.right.toArray(), loads: [feet.leftLoad, feet.rightLoad] },
      }
    }
    window.cleanup = () => { stage.dispose(); j.dispose(); r.dispose() }
    return { preset, width: box.width, height: box.height, pixels: [r.domElement.width,r.domElement.height], dt, device, missing, signature, occlusion, frames: [] }
  })
  const sequence = [
    { name: 'idle', ticks: 78 },
    { name: 'walk', ticks: 29, key: { forward: 1 } },
    { name: 'heel', ticks: 0, view: [-1.15, .47, -.92, .21, 43] },
    { name: 'side', ticks: 31, key: { right: 1, turn: .65 } },
    { name: 'slide', ticks: 0, view: [.84, .42, -1.42, .24, 41] },
    { name: 'turn', ticks: 18, key: { turn: 1 } },
    { name: 'pivot', ticks: 0, view: [.30, .39, -1.27, .22, 39] },
    { name: 'brisk', ticks: 25, key: { forward: 1, brisk: true, turn: -.7 } },
    { name: 'front', ticks: 0, view: [.65, 1.32, -2.45, .87, 52] },
    { name: 'strafe', ticks: 24, key: { right: -1 } },
    { name: 'redirect', ticks: 7, key: { forward: -1, right: -1 } },
    { name: 'retreat', ticks: 16, key: { forward: -1, right: -1 } },
  ]
  for (const step of sequence) {
    const frame = await page.evaluate(step => window.advance(step), step)
    const path = destination + '/vis2-stage-' + step.name + '.png'
    await page.screenshot({ path, timeout: 60000 })
    report.frames.push({ ...step, path, ...frame })
    console.log(step.name, 'phase', frame.gaitPhase.toFixed(4), 'loads', frame.feet.loads.map(v => v.toFixed(3)))
  }
  await page.evaluate(() => window.cleanup())
  await writeFile(destination + '/vis2-stage.json', JSON.stringify(report, null, 2) + '\n')
  if (errors.length || report.missing.length) throw new Error([...errors, ...report.missing].join('\n'))
  console.log(report.preset, report.device, report.signature)
} finally {
  await browser.close()
}
