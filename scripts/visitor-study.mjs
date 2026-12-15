/** Deterministic studio turntables for geometry and motion review. These are
 * neutral-light diagnostics. The production views use scripts/study.mjs. */
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { launchOptions } from './renderer.mjs'

const destination = 'output/playwright/scratch'
await mkdir(destination, { recursive: true })
const browser = await chromium.launch(launchOptions)
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  // Compile only this rig in memory. The isolated page needs neither the
  // production scene nor an HTTP server and makes no network requests.
  const standalone = await build({
    stdin: {contents: `
      export * as T from 'three'
      export { createVisitor } from './src/player/visitor'
      export { visitorStride } from './src/player/visitor-motion'
    `, resolveDir: process.cwd()},
    bundle: true, write: false, format: 'iife', globalName: 'visitorTest',
  })
  await page.addScriptTag({content: standalone.outputFiles[0].text})
  const setup = await page.evaluate(async () => {
    const { T, createVisitor, visitorStride } = window.visitorTest
    const visitor = createVisitor()
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.17
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const scene = new T.Scene()
    const floor = new T.Mesh(new T.PlaneGeometry(100, 100),
      new T.MeshStandardMaterial({ color: 0x8a817b, roughness: .86 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.background = new T.Color(0x9a9891)
    const key = new T.DirectionalLight(0xffeee5, 2.5)
    key.position.set(2, 3.4, -2.6)
    key.target.position.set(0, .9, 0)
    key.castShadow = true
    Object.assign(key.shadow.camera, { top: 1.3, bottom: -1.3, right: 1.3, left: -1.3, far: 11 })
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.normalBias = .0019
    key.shadow.bias = -.00014
    const fill = new T.HemisphereLight(0xe6f3ff, 0xffe1ca, 1.5)
    const rim = new T.DirectionalLight(0xffe0bc, 2.6)
    rim.position.set(-1, 1, 2)
    scene.add(visitor.root, floor, key, key.target, fill, rim)
    const camera = new T.PerspectiveCamera(23, 1, .02, 100)
    const sheets = {
      pose: [4, 390, 740, [
        {}, { angle: 157 }, { angle: 65, reach: 1, z: -.24 }, { angle: 56, seated: true, y: .69, z: -.18 },
      ]],
      face: [2, 680, 660, [
        { angle: 0 }, { angle: 48 }, { angle: -90 }, { angle: 150, pitch: .16 },
      ].map(p => ({ y: 1.605, h: .359, ...p }))],
      blink: [2, 704, 267, [.61, 2.66, 2.70, 2.76, 4.22, 12.12]
        .map(time => ({ y: 1.583, z: -.105, h: .081, time }))],
      glance: [3, 478, 291, [-45, 0, 45]
        .map(angle => ({ angle, time: .61, y: 1.581, z: -.098, h: .115 }))],
      orbit: [3, 492, 650, [
        {angle: 20}, {angle: -38}, {angle: 150}, {angle: 11, speed: 2.22, phase: .27},
        {angle: 178, speed: 2.22, phase: .14}, {angle: -166, h: 1.83, y: .922},
      ].map(p => ({ y: 1.437, h: .704, pitch: .067, ...p }))],
      amber: [3, 488, 622, [
        {angle: 28}, {angle: 162}, {angle: -33, seated: true, seatKind: 'projection', y: 1.10},
      ].map(p => ({ y: 1.429, h: .728, pitch: .024, ...p }))],
      upper: [3, 542, 660, [
        { angle: 0 }, { angle: 145 }, { angle: -176, speed: 2.22, phase: .21 },
      ].map(p => ({ y: p.speed ? 1.16 : 1.19, h: .785, ...p }))],
      hand: [3, 470, 610, [
        { angle: 65, x: .248, y: .751, h: .30 },
        { angle: -80, x: -.244, y: .742, h: .30 },
        { angle: 0, y: .656, h: .51, z: -.23, pitch: .86, seated: true },
      ]],
      gesture: [3, 486, 520, [
        { angle: 65, x: .219, y: 1.215, h: .30, z: -.56, reach: 1 },
        { angle: 109, x: .207, y: .925, h: .31, z: -.008, speed: 4.05 },
        { angle: 31, x: .201, y: 1.01, h: .334, z: -.292, speed: 4.05, phase: .5 },
      ]],
      shoes: [3, 487, 520, [20, 146, -82].map(angle => ({ angle, y: .135, z: -.05, h: .495, pitch: .38 }))],
    }
    for (const [name, speed, angle] of [
      ['walk', 2.22, 104], ['front', 2.22, 19], ['run', 4.05, 92], ['back', 2.22, 181],
    ]) {
      sheets[name] = [6, 298, 450, Array.from({ length: 12 }, (_, i) =>
        ({ angle, speed, phase: i / 12, time: i * visitorStride(speed) / (12 * speed) }))]
    }
    window.study = name => {
      const [cols, width, height, poses] = sheets[name]
      const canvas = document.createElement('canvas')
      canvas.width = width * cols
      canvas.height = height * Math.ceil(poses.length / cols)
      renderer.setSize(width, height)
      const ctx = canvas.getContext('2d')
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      const shade = name === 'orbit'
      const amber = name === 'amber'
      key.color.set(shade ? 0xffe7bd : amber ? 0xffd19b : 0xffeee5)
      key.intensity = shade ? .21 : amber ? 1.44 : 2.5
      fill.color.set(shade ? 0xd6e6ff : amber ? 0xffeddb : 0xe6f3ff)
      fill.groundColor.set(shade ? 0x74644b : amber ? 0xc87a41 : 0xffe1ca)
      fill.intensity = shade ? 1.41 : amber ? 1.17 : 1.5
      rim.intensity = shade ? .56 : amber ? 2.1 : 2.6
      scene.background.set(shade ? 0x383d3d : amber ? 0x503c30 : 0x9a9891)
      floor.visible = !shade && !amber
      poses.forEach((sample, i) => {
        const { angle = 0, x = 0, y = .886, z = 0, h = 1.94, pitch = .028 } = sample
        const yaw = T.MathUtils.degToRad(angle)
        const dist = h / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))
        camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist,
          z - Math.cos(yaw) * Math.cos(pitch) * dist)
        camera.lookAt(x, y, z)
        visitor.pose({ speed: 0, distance: 0, time: .61, reach: 0, turn: 0, seated: false, ...sample })
        renderer.render(scene, camera)
        ctx.drawImage(renderer.domElement, width * (i % cols), height * Math.floor(i / cols))
      })
      return canvas.toDataURL('image/png').split(',')[1]
    }
    window.cleanup = () => {
      visitor.dispose()
      key.shadow.dispose()
      floor.geometry.dispose()
      floor.material.dispose()
      renderer.dispose()
    }
    const m = visitor.root.children[0]
    return {
      names: Object.keys(sheets), bones: m.skeleton.bones.length,
      vertices: m.geometry.attributes.position.count, triangles: m.geometry.index.count / 3,
    }
  })
  console.log(setup)
  const repeats = new Map()
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : setup.names) {
    if (!setup.names.includes(name)) throw new Error('Unknown sheet ' + name)
    const data = await page.evaluate(name => window.study(name), name)
    if (process.env.VERIFY) repeats.set(name,data)
    const path = destination + '/vis2-' + (process.env.PREFIX || '') + name + '.png'
    await writeFile(path, Buffer.from(data, 'base64'))
    console.log(path)
  }
  for (const [name,first] of repeats) {
    const second = await page.evaluate(name => window.study(name), name)
    if (first !== second) throw new Error('Non-repeatable visitor image ' + name)
    console.log('Identical on replay', name)
  }
  await page.evaluate(() => window.cleanup())
  if (errors.length) throw new Error(errors.join('\n'))
} finally {
  await browser.close()
}
