import * as T from 'three'
import { momentsPerCity } from './cities'

const TAU = Math.PI * 2
const animateDetail = new WeakMap<T.Object3D, (seconds: number) => void>()

function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function finish(color: string, metalness = 0.34, roughness = 0.33, glow = 0.11) {
  return new T.MeshPhysicalMaterial({
    color, metalness, roughness, clearcoat: 0.44,
    emissive: color, emissiveIntensity: glow, side: T.DoubleSide,
  })
}

function glass(color: string, opacity = 0.29) {
  return new T.MeshPhysicalMaterial({
    color, emissive: color, emissiveIntensity: 0.15, metalness: 0.24, roughness: 0.16,
    transparent: true, opacity, depthWrite: false, side: T.DoubleSide,
  })
}

function thread(color: string, opacity = 0.5) {
  return new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
}

function mesh(geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const object = new T.Mesh(geometry, material)
  object.position.set(x, y, z)
  return object
}

function bar(from: T.Vector3, to: T.Vector3, size: number, material: T.Material, sides = 7) {
  const span = to.clone().sub(from)
  const middle = from.clone().addScaledVector(span, 0.5)
  const object = mesh(new T.CylinderGeometry(size, size, span.length(), sides), material, middle.x, middle.y, middle.z)
  object.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), span.normalize())
  return object
}

function line(points: T.Vector3[], material: T.LineBasicMaterial) {
  return new T.Line(new T.BufferGeometry().setFromPoints(points), material)
}

function edges(geometry: T.BufferGeometry, material: T.LineBasicMaterial, threshold = 18) {
  return new T.LineSegments(new T.EdgesGeometry(geometry, threshold), material)
}

function strip(length: number, width: number, turns: number, phase: number, rise: number) {
  const columns = 86
  const positions = []
  const indices = []
  for (let index = 0; index <= columns; index++) {
    const t = index / columns
    const angle = (t - 0.5) * turns + phase
    const taper = (0.12 + 0.88 * Math.sin(t * Math.PI)) * width
    for (const edge of [-1, 1]) {
      const twist = t * TAU * 1.16 + phase
      positions.push(
        (length + Math.sin(twist) * taper * edge) * Math.cos(angle) - length * Math.cos(phase),
        (length * 0.63 + Math.sin(twist) * taper * edge) * Math.sin(angle) - length * 0.63 * Math.sin(phase) + (t - 0.5) * rise,
        Math.sin(angle + phase) * 0.5 + Math.cos(twist) * taper * edge,
      )
    }
    if (index > 0) {
      const base = index * 2 - 2
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function leaves(seed: number, palette: string[], petals = false, count = petals ? 43 : 31) {
  const group = new T.Group()
  const random = randomFrom(seed)
  const materials = palette.map((color) => finish(color, 0.27, 0.39, 0.22))
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([
    0, -0.6, 0, -0.39, -0.07, 0.04, -0.48, 0.26, 0.01, -0.29, 0.52, 0.04,
    -0.12, 0.57, 0.05, 0, petals ? 0.41 : 0.75, 0.06, 0.16, 0.61, 0.04,
    0.44, 0.37, 0.02, 0.43, 0.07, 0.05, 0.23, -0.27, 0.02, 0, 0.13, 0.22,
  ], 3))
  const faces = []
  for (let i = 0; i < 10; i++) faces.push(10, i, (i + 1) % 10)
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  const leaves: { object: T.Mesh; origin: T.Vector3; tilt: number; angle: number; size: number }[] = []
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996
    const radius = Math.sqrt(i / count)
    const object = mesh(geometry, materials[i % materials.length],
      Math.cos(angle) * radius * 1.55,
      Math.sin(angle) * radius * 2.0,
      (random() - 0.5) * 1.55,
    )
    const size = i < 6 ? 0.19 + random() * 0.22 : 0.031 + random() * 0.19
    object.scale.setScalar(size)
    object.rotation.set(random() * 2.4, random() * 2.2, angle)
    leaves.push({ object, origin: object.position.clone(), tilt: object.rotation.y, angle, size })
    group.add(object)
  }
  animateDetail.set(group, (seconds) => {
    for (const { object, origin, tilt, angle, size } of leaves) {
      const drift = Math.sin(seconds * 0.61 + angle)
      object.position.x = origin.x + (drift - Math.sin(angle)) * 0.16
      const fall = T.MathUtils.euclideanModulo(origin.y + 1.23 - seconds * (petals ? 0.093 : 0.16), 2.46)
      object.position.y = fall - 1.23 + drift * 0.065
      object.scale.setScalar(size * T.MathUtils.smoothstep(Math.min(fall, 2.46 - fall), 0, 0.28))
      object.rotation.y = tilt + seconds * 0.22 + drift * 0.24
    }
  })
  return group
}

function torii() {
  const group = new T.Group()
  const lacquer = finish('#a33c4d', 0.35, 0.31, 0.16)
  const dark = finish('#4a263f')
  const gold = finish('#efaa8b', 0.55)
  const points = [
    new T.Vector3(-1.45, 0.63, -0.04), new T.Vector3(-0.84, 0.42, 0),
    new T.Vector3(0, 0.35, 0.06), new T.Vector3(0.86, 0.44, 0),
    new T.Vector3(1.52, 0.69, -0.04),
  ]
  const curve = new T.CatmullRomCurve3(points)
  group.add(mesh(new T.TubeGeometry(curve, 42, 0.074, 7, false), lacquer))
  group.add(line(curve.getPoints(48).map((point) => point.add(new T.Vector3(0, 0.081, 0.035))), thread('#f3a495', 0.6)))
  group.add(mesh(new T.BoxGeometry(2.22, 0.12, 0.15), dark, 0, 0.05, 0.06))
  group.add(mesh(new T.BoxGeometry(2.06, 0.045, 0.16), gold, -0.07, 0.015, 0.06))
  for (const side of [-1, 1]) {
    const post = mesh(new T.BoxGeometry(0.14, 1.29, 0.18), lacquer, 0.70 * side, -0.31, 0.04)
    post.rotation.z = -side * 0.085
    group.add(post)
    const lower = mesh(new T.BoxGeometry(0.14, 0.59, 0.17), dark, side * 0.82, -1.21, 0.04)
    lower.rotation.z = -side * 0.085
    group.add(lower)
  }
  return group
}

function lantern(paper: boolean) {
  const group = new T.Group()
  const profile = paper
    ? [[0.26, -0.43], [0.43, -0.35], [0.55, -0.14], [0.55, 0.14], [0.43, 0.35], [0.26, 0.43]]
    : [[0.10, -0.65], [0.38, -0.44], [0.43, -0.29], [0.34, 0.32], [0.18, 0.47], [0.08, 0.66]]
  const segments = paper ? 28 : 6
  const shell = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), segments)
  group.add(mesh(shell, glass(paper ? '#cf6b77' : '#ffae49', 0.54)))
  const frame = finish(paper ? '#da8c88' : '#e8a853', 0.57, 0.28, 0.28)
  group.add(mesh(new T.SphereGeometry(paper ? 0.11 : 0.12, 12, 8), new T.MeshBasicMaterial({ color: paper ? '#f6a78e' : '#ffc775' })))
  for (const [radius, y] of profile) {
    const ring = mesh(new T.TorusGeometry(radius, paper ? 0.012 : 0.019, 5, segments), frame, 0, y, 0)
    ring.rotation.x = Math.PI / 2
    group.add(ring)
  }
  if (!paper) group.add(edges(shell, thread('#ffd093', 0.8), 19))
  const handle = mesh(new T.TorusGeometry(0.085, 0.017, 5, 14), frame, 0, paper ? 0.52 : 0.73, 0)
  group.add(handle)
  return group
}

function ribbons(colors: string[], winter = false) {
  const group = new T.Group()
  colors.forEach((color, index) => {
    const geometry = strip(0.95 + index * 0.27, winter ? 0.23 - index * 0.027 : 0.19 - index * 0.021,
      winter ? 2.8 : 2.42, 0.18 + index * 0.49, 1.32 + index * 0.17)
    const material = winter ? glass(color, 0.36 - index * 0.055) : finish(color, 0.54, 0.29, 0.17)
    const surface = mesh(geometry, material)
    const points = geometry.getAttribute('position')
    surface.add(line(Array.from({ length: points.count / 2 }, (_, point) => {
      return new T.Vector3().fromBufferAttribute(points, point * 2 + 1)
    }), thread(color, winter ? 0.48 : 0.47)))
    surface.rotation.set(0.1 * index, -0.22 * index, -0.29 * index)
    if (winter) {
      for (let band = 1; band <= 3; band++) {
        const fine = Array.from({ length: points.count / 2 }, (_, point) => {
          const a = new T.Vector3().fromBufferAttribute(points, point * 2)
          const b = new T.Vector3().fromBufferAttribute(points, point * 2 + 1)
          return a.lerp(b, band / 4).add(new T.Vector3(0, 0, 0.002 * band))
        })
        surface.add(line(fine, thread(color, 0.17 - band * 0.025)))
      }
    }
    animateDetail.set(surface, (seconds) => {
      surface.rotation.x = 0.1 * index + Math.sin(seconds * 0.53 + index) * 0.13
      surface.rotation.z = -0.29 * index + Math.sin(seconds * 0.72) * (winter ? 0.11 : 0.045)
    })
    group.add(surface)
  })
  return group
}

function needles() {
  const group = new T.Group()
  const random = randomFrom(74)
  const steel = finish('#b4adb9', 0.69, 0.21)
  const rose = finish('#e58f91', 0.52, 0.26, 0.30)
  for (let i = 0; i < 15; i++) {
    const start = new T.Vector3((random() - 0.5) * 2.4, (random() - 0.5) * 1.2, (random() - 0.5) * 0.55)
    const end = start.clone().add(new T.Vector3(0.14, 0.14 + random() * 0.96, -0.08))
    group.add(bar(start, end, 0.009 + random() * 0.02, i % 4 === 0 ? rose : steel, 4))
  }
  return group
}

function bubbles() {
  const group = new T.Group()
  const random = randomFrom(43)
  const surface = glass('#dab177', 0.16)
  const metal = thread('#e7bc82', 0.45)
  for (let i = 0; i < 14; i++) {
    const r = i === 0 ? 0.68 : 0.06 + random() * 0.33
    const bubble = mesh(new T.SphereGeometry(r, 19, 14), surface, (random() - 0.5) * 2.85, (random() - 0.5) * 2.2, (random() - 0.5) * 1.1)
    const arc = new T.EllipseCurve(0, 0, r, r, 0.18, Math.PI * 1.33)
    bubble.add(line(arc.getPoints(34).map((p) => new T.Vector3(p.x, p.y, 0)), metal))
    group.add(bubble)
  }
  return group
}

function facets(seed: number, colors: string[], ice = false) {
  const group = new T.Group()
  const random = randomFrom(seed)
  const materials = colors.map((color) => ice ? glass(color, 0.34) : finish(color, 0.25, 0.53, 0.11))
  const outline = thread(colors[0], ice ? 0.36 : 0.24)
  for (let i = 0; i < 16; i++) {
    const geometry = ice ? new T.CylinderGeometry(0, 0.51, 1.4, 5, 1) : new T.DodecahedronGeometry(0.55, 0)
    const object = mesh(geometry, materials[i % materials.length], (random() - 0.5) * 3, (random() - 0.5) * 2.3, (random() - 0.5) * 0.9)
    const size = i < 3 ? 0.67 + random() * 0.25 : 0.1 + random() * 0.37
    object.scale.set(size * (0.8 + random() * 0.6), size * (ice ? 1.68 : 0.8 + random() * 0.5), size)
    object.rotation.set(random() * 2, random() * 3.3, (random() - 0.5) * 2)
    object.add(edges(geometry, outline))
    group.add(object)
  }
  return group
}

function sand() {
  const group = new T.Group()
  const random = randomFrom(92)
  const bronze = thread('#d7a16b', 0.42)
  for (let row = 0; row < 16; row++) {
    const points = Array.from({ length: 40 }, (_, index) => {
      const t = index / 39 - 0.5
      return new T.Vector3(t * 3.2, Math.sin(t * 5.2 + row * 0.17) * 0.55 + row * 0.056 - 0.42, row * -0.046 + Math.cos(t * 8.1) * 0.12)
    })
    group.add(line(points, bronze))
  }
  const grains = finish('#cc965e')
  for (let i = 0; i < 48; i++) {
    const object = mesh(new T.TetrahedronGeometry(0.012 + random() * 0.028), grains,
      (random() - 0.5) * 3.8, (random() - 0.5) * 1.9, (random() - 0.5) * 1.0)
    group.add(object)
  }
  return group
}

function lattice() {
  const group = new T.Group()
  const wide = thread('#b28566', 0.61)
  const fine = thread('#cc9d77', 0.38)
  const pointAt = (t: number, side: number) => new T.Vector3(
    (t - 0.5) * 2.9, Math.sin(t * 4.65) * 0.71 + side * 0.24 * Math.cos(t * 5),
    Math.sin(t * 6) * 0.55 + side * 0.25 * Math.sin(t * 5),
  )
  for (const side of [-1, 0, 1]) {
    group.add(line(Array.from({ length: 66 }, (_, i) => pointAt(i / 65, side)), wide))
  }
  for (let i = 0; i < 30; i++) {
    group.add(line([pointAt(i / 30, -1), pointAt((i + 1) / 30, 1), pointAt((i + 1) / 30, -1)], fine))
  }
  return group
}

function fans() {
  const group = new T.Group()
  const brass = finish('#dc9e78', 0.62, 0.3, 0.2)
  const wire = thread('#ffc4a2', 0.53)
  for (const [x, y, scale] of [[-0.65, -0.33, 0.67], [0.18, 0.13, 1], [0.76, -0.31, 0.54]]) {
    const fan = new T.Group()
    for (let i = 0; i <= 12; i++) {
      const angle = 0.16 + i / 12 * (Math.PI - 0.32)
      const radius = i % 3 === 0 ? 0.97 : 0.78
      fan.add(bar(new T.Vector3(), new T.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.05), 0.012, brass, 4))
    }
    for (const r of [0.35, 0.61, 0.8, 1.01]) {
      const arc = new T.EllipseCurve(0, 0, r, r, 0.12, Math.PI - 0.12)
      fan.add(line(arc.getPoints(30).map((p) => new T.Vector3(p.x, p.y, 0.06)), wire))
    }
    fan.scale.setScalar(scale)
    fan.position.set(x, y, 0)
    group.add(fan)
  }
  return group
}

function flurries(seed: number, polar: boolean, spread = 1) {
  const group = new T.Group()
  const random = randomFrom(seed)
  const ice = finish(polar ? '#c5e5ec' : '#d4c8d8', 0.24, 0.39, 0.31)
  const count = polar ? Math.round(80 * spread) : 47
  const volume = new T.InstancedMesh(new T.OctahedronGeometry(1), ice, count)
  volume.frustumCulled = false
  volume.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const particles = Array.from({ length: count }, () => ({
    x: (random() - 0.5) * 4.1,
    y: (random() - 0.5) * 2.5,
    z: (random() - 0.5) * 2.1,
    radius: 0.008 + random() ** 2 * 0.075,
    angle: random() * TAU,
    speed: 0.11 + random() * 0.24,
  }))
  const grain = new T.Object3D()
  const move = (seconds: number) => {
    for (const [i, { x, y, z, radius, angle, speed }] of particles.entries()) {
      const displacement = seconds * speed
      const drift = Math.sin(seconds * 1.06 + angle)
      const across = polar ? T.MathUtils.euclideanModulo(x + 2.05 + displacement, 4.1) - 2.05 : x + drift * 0.13
      const down = polar ? y + drift * 0.17 : T.MathUtils.euclideanModulo(y + 1.25 - displacement, 2.5) - 1.25
      const edge = 1 - T.MathUtils.smoothstep(polar ? Math.abs(across) : Math.abs(down), polar ? 1.7 : 1.0, polar ? 2.05 : 1.25)
      grain.position.set(across * spread, down * Math.sqrt(spread), z + drift * 0.18)
      grain.scale.setScalar(radius * edge / Math.sqrt(spread))
      if (polar) grain.scale.x *= 1.65
      grain.rotation.set(angle + seconds * 0.33, angle * 0.83 + displacement, angle + seconds * 0.51)
      grain.updateMatrix()
      volume.setMatrixAt(i, grain.matrix)
    }
    volume.instanceMatrix.needsUpdate = true
  }
  animateDetail.set(group, move)
  move(0)
  group.add(volume)
  return group
}

function polarVeil() {
  const geometry = new T.PlaneGeometry(1, 1, 96, 9)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
      uJade: { value: new T.Color('#82dbc8') },
      uViolet: { value: new T.Color('#889ede') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float x = position.x * 9.8;
        float bend = sin(x * 0.66 + uTime * 0.23);
        float rib = cos(x * 2.2 - uTime * 0.47);
        float upper = 0.65 + 0.18 * sin(x * 1.35 + uTime * 0.3);
        vec3 p = vec3(
          x, 2.52 + bend * 0.32 + rib * 0.092 + uv.y * upper - abs(x) * 0.105,
          -4.8 + bend * 0.49 + rib * 0.22
        );
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uJade;
      uniform vec3 uViolet;
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        float sides = pow(sin(vUv.x * 3.14159), 1.6);
        float base = smoothstep(0.0, 0.11, vUv.y) * exp(-vUv.y * 4.3);
        float pleats = 0.47 + 0.22 * sin(vUv.x * 51.0 + vUv.y * 1.7 + uTime * 0.43)
                      + 0.12 * sin(vUv.x * 134.0 - uTime * 0.22);
        float color = 0.37 + 0.33 * sin(vUv.x * 7.5 + vUv.y * 3.5 + uTime * 0.29);
        gl_FragColor = vec4(mix(uJade, uViolet, color), sides * base * pleats * uStrength);
        #include <colorspace_fragment>
      }
    `,
  })
  return new T.Mesh(geometry, material)
}

type Pose = readonly [x: number, y: number, depth: number, scale: number, pitch: number, yaw: number, roll: number]
type Performer = {
  group: T.Group
  slot: number
  materials: { material: T.Material; opacity: number; transparent: boolean }[]
  pose: number[]
  details: ((seconds: number) => void)[]
  foreground: boolean
}
type Ensemble = { rear: T.Group; front: T.Group; performers: Performer[] }

const poses: readonly Pose[] = [
  [3.78, 0.82, -0.8, 1.07, 0.14, -0.22, -0.27],
  [-3.42, 1.48, -1.3, 0.71, -0.16, 0.36, 0.16],
  [2.76, -1.57, 0.87, 0.57, 0.29, -0.35, 0.33],
  [2.73, 2.36, -0.95, 0.61, 0.30, 0.79, 0.29],
  [-2.92, -1.31, 0.77, 0.60, -0.34, 0.33, -0.36],
]

function assemble(rear: T.Scene, front: T.Scene, motifs: (T.Group | null)[]): Ensemble {
  const backRoot = new T.Group()
  const frontRoot = new T.Group()
  rear.add(backRoot)
  front.add(frontRoot)
  // Preserve the original five pose slots when a landmark replaces a performer.
  const performers = motifs.flatMap((group, index) => {
    if (!group) return []
    const materials = new Set<T.Material>()
    const details: Performer['details'] = []
    group.traverse((object) => {
      const animate = animateDetail.get(object)
      if (animate) details.push(animate)
      if (object instanceof T.Mesh || object instanceof T.Line || object instanceof T.Points) {
        const list = Array.isArray(object.material) ? object.material : [object.material]
        list.forEach((material) => materials.add(material))
      }
    })
    const foreground = poses[index][2] > 0
    return [{
      group, slot: index, foreground, details, pose: [...poses[index]],
      materials: Array.from(materials, (material) => ({ material, opacity: material.opacity, transparent: material.transparent })),
    }]
  })
  return { rear: backRoot, front: frontRoot, performers }
}

export function buildChoreography(rear: T.Scene, front: T.Scene) {
  const ensembles = [
    assemble(rear, front, [
      ribbons(['#d58389', '#a8506a', '#d9a08f']), torii(), lantern(true),
      leaves(27, ['#e99ba0', '#c66f87', '#f1b1af', '#ab526e'], true), needles(),
    ]),
    assemble(rear, front, [
      bubbles(), lantern(false), null, facets(87, ['#bd9867', '#815c45', '#ac7954']), sand(),
    ]),
    assemble(rear, front, [
      lattice(), null, facets(115, ['#c1c9b8', '#dec79d', '#9b9d9f'], true),
      leaves(98, ['#bb703e', '#d8a36d', '#7f453d', '#d98657']), null,
    ]),
    assemble(rear, front, [
      fans(), null, null, leaves(143, ['#cc775c', '#bb604f', '#7f4749']), flurries(154, false),
    ]),
    assemble(rear, front, [
      ribbons(['#79b9cd', '#a0dfd5', '#9779b5', '#9cc7ef'], true),
      facets(122, ['#9dcce0', '#7e9bb4', '#b5d6e9'], true),
      flurries(35, true), facets(174, ['#525e70', '#3e4c60', '#687484']), flurries(114, true),
    ]),
  ]

  const springPetals = [-1, 1].map((side, index) => {
    const group = leaves(184 + index * 57, ['#e59aab', '#b86586', '#f1b2b9'], true, 17)
    ensembles[0].rear.add(group)
    return { group, side }
  })
  const polarWind = flurries(660, true, 2.64)
  polarWind.position.set(0.18, 0.80, -4)
  const aurora = polarVeil()
  ensembles[4].rear.add(polarWind, aurora)

  let previousCity = -1
  return (city: number, phase: number, seconds: number, dt: number, aspect: number, reduced: boolean) => {
    const changed = city !== previousCity
    if (changed) {
      for (const [index, ensemble] of ensembles.entries()) {
        ensemble.rear.visible = index === city
        ensemble.front.visible = index === city
      }
      previousCity = city
    }
    const ensemble = ensembles[city]
    const score = T.MathUtils.clamp(phase * momentsPerCity - 0.5, 0, momentsPerCity - 1)
    const step = reduced ? Math.round(score) : Math.floor(score)
    const next = Math.min(momentsPerCity - 1, step + 1)
    const mix = reduced ? 0 : T.MathUtils.smootherstep(score - step, 0, 1)
    const response = changed || reduced ? 1 : 1 - Math.exp(-dt * 7.4)
    const spread = T.MathUtils.clamp((aspect - 0.48) / 1.07, 0, 1)
    const time = reduced ? 0 : seconds
    const arrival = city === 0 ? 1 : T.MathUtils.smootherstep(phase, 0, 0.14)
    const departure = city === ensembles.length - 1 ? 1 : 1 - T.MathUtils.smootherstep(phase, 0.85, 0.985)
    const appearance = reduced ? 1 : arrival * departure
    if (city === 0) {
      for (const { group, side } of springPetals) {
        group.position.set(side * (2.28 + spread * 0.92), side === 1 ? 2.47 : 1.97, -2.2)
        group.scale.setScalar(0.51 * appearance)
        animateDetail.get(group)?.(time * 0.89)
      }
    }
    if (city === 4) {
      polarWind.scale.setScalar(0.94 * (0.66 + spread * 0.34) * appearance)
      animateDetail.get(polarWind)?.(time * 0.75)
      aurora.scale.x = 0.68 + 0.32 * spread
      aurora.material.uniforms.uStrength.value = appearance * (0.30 + phase * 0.39)
      aurora.material.uniforms.uTime.value = time
    }

    for (const performer of ensemble.performers) {
      const index = performer.slot
      const fromSlot = (index - step + momentsPerCity) % momentsPerCity
      const toSlot = (index - next + momentsPerCity) % momentsPerCity
      const from = poses[fromSlot]
      const to = poses[toSlot]
      for (let k = 0; k < from.length; k++) {
        performer.pose[k] = T.MathUtils.lerp(performer.pose[k], T.MathUtils.lerp(from[k], to[k], mix), response)
      }
      const [x, y, z, size, pitch, yaw, roll] = performer.pose
      const snow = T.MathUtils.smootherstep(phase, 0.28, 0.88)
      const season = city === 3 && index === 4 ? 0.06 + 0.94 * snow : city === 3 && index === 3 ? 1 - 0.79 * snow : 1
      const accentScale = city === 2 && index === 2 ? 0.61 : city === 4 && index === 3 ? 0.49 : 1
      const finishOpacity = appearance * season * (city === 2 && index === 2 ? 0.74 : 1)
      performer.details.forEach((animate) => animate(time))
      const drift = Math.sin(time * 0.47 + index * 1.9)
      const detail = Math.cos(time * 0.57 + index)
      performer.group.position.set(
        x * (0.72 + spread * 0.28) + (reduced ? 0 : drift * 0.105),
        y * (0.74 + spread * 0.26) + (1 - spread) * 0.22 + (reduced ? 0 : detail * 0.092),
        z + (reduced ? 0 : drift * 0.31),
      )
      performer.group.scale.setScalar(size * accentScale * (0.70 + spread * 0.3) * (0.94 + appearance * 0.06))
      performer.group.rotation.set(pitch + drift * 0.13, yaw + detail * 0.18, roll + drift * 0.079)
      let foreground = performer.foreground
      if (city === 0 || city === 4) {
        const depth = performer.group.position.z
        // A dead band across the globe plane keeps the performer in its previous layer.
        if (depth > 0.28) foreground = true
        if (depth < -0.28) foreground = false
      } else {
        foreground = index === 2 || index === 4
      }
      const parent = foreground ? ensemble.front : ensemble.rear
      if (performer.group.parent !== parent) parent.add(performer.group)
      performer.foreground = foreground

      for (const { material, opacity, transparent } of performer.materials) {
        // Keep original transparency for glass and make opaque forms settle into the scene.
        material.transparent = transparent || finishOpacity < 0.997
        material.opacity = opacity * finishOpacity
      }
    }
  }
}

export function addStudioLights(scene: T.Scene) {
  scene.add(new T.HemisphereLight('#dbb7c5', '#35283e', 1.22))
  const key = new T.DirectionalLight('#ffdbb8', 2.35)
  key.position.set(-4, 6, 5)
  const rim = new T.DirectionalLight('#acccfa', 1.57)
  rim.position.set(4, -1, -2)
  scene.add(key, rim)
  return { key, rim }
}

export function makeOrbits() {
  const group = new T.Group()
  const specifications = [
    [4.65, 1.41, -0.40, 0.23], [4.46, 1.59, -0.35, 0.14],
    [3.89, 1.68, 0.35, 0.21], [4.15, 1.86, 0.38, 0.12],
    [3.29, 2.88, -0.61, 0.12], [3.19, 2.73, -0.72, 0.105],
    [5.10, 2.56, -0.245, 0.105],
  ]
  const materials: T.LineBasicMaterial[] = []
  specifications.forEach(([major, minor, angle, opacity], index) => {
    const material = thread('#e4a1a5', opacity * 0.86)
    materials.push(material)
    const ellipse = new T.EllipseCurve(0, 0, major, minor, 0.02 + index * 0.10, TAU - index * 0.055)
    const points = ellipse.getPoints(180).map((point, i) => new T.Vector3(point.x, point.y, Math.sin(i / 180 * TAU) * 0.24))
    const orbit = line(points, material)
    orbit.rotation.z = angle
    group.add(orbit)
  })
  return { group, materials }
}

export function makeStars() {
  const random = randomFrom(43321)
  const size = []
  const brightness = []
  const positions = []
  for (let i = 0; i < 570; i++) {
    positions.push((random() - 0.5) * 22, (random() - 0.5) * 13, -7 - random() * 1.4)
    size.push(0.7 + random() ** 4 * 2.7)
    brightness.push(0.12 + random() ** 2 * 0.44)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('size', new T.Float32BufferAttribute(size, 1))
  geometry.setAttribute('brightness', new T.Float32BufferAttribute(brightness, 1))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uRatio: { value: 1 } },
    vertexShader: `
      attribute float size;
      attribute float brightness;
      uniform float uRatio;
      varying float vBrightness;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(1.2, size * uRatio);
        vBrightness = brightness;
      }
    `,
    fragmentShader: `
      varying float vBrightness;
      void main() {
        float distanceFromCore = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(0.92, 0.77, 0.73, (1.0 - smoothstep(0.06, 0.5, distanceFromCore)) * vBrightness);
      }
    `,
  })
  return new T.Points(geometry, material)
}
