import type { MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import * as T from 'three'
import { cities, locate } from './cities'
import { addStudioLights, buildChoreography, makeOrbits, makeStars } from './choreography'
import { createLandmarks } from './landmarks'
import { cityOrientation, createPlanet, earthRadius, positionOnEarth } from './planet'

type Props = {
  progress: MotionValue<number>
  reduced: boolean
  navigate: (index: number) => void
  stage: RefObject<HTMLDivElement | null>
}

const geography = cities.map(({ latitude, longitude }) => positionOnEarth(latitude, longitude))
const viewpoints = geography.map(cityOrientation)
const tints = cities.map(({ accent }) => new T.Color(accent))
const keyTints = cities.map(({ light }) => new T.Color(light))
const rimTints = cities.map(({ rim }) => new T.Color(rim))

function renderer(canvas: HTMLCanvasElement) {
  return new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
}

function disposeScene(scene: T.Scene) {
  const geometries = new Set<T.BufferGeometry>()
  const materials = new Set<T.Material>()
  scene.traverse((object) => {
    if (object instanceof T.Mesh || object instanceof T.Line || object instanceof T.Points) {
      geometries.add(object.geometry)
      const list = Array.isArray(object.material) ? object.material : [object.material]
      list.forEach((material) => materials.add(material))
    }
  })
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => material.dispose())
}

export function EarthStage({ progress, reduced, navigate, stage }: Props) {
  const rear = useRef<HTMLCanvasElement>(null)
  const center = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)
  const grip = useRef<HTMLDivElement>(null)
  const markers = useRef<(HTMLButtonElement | null)[]>([])
  const reducedRef = useRef(reduced)
  const [available, setAvailable] = useState(true)

  useEffect(() => { reducedRef.current = reduced }, [reduced])

  useEffect(() => {
    if (!rear.current || !center.current || !front.current || !grip.current || !stage.current) return
    const surface = stage.current
    const handle = grip.current
    const layers: T.WebGLRenderer[] = []
    try {
      for (const canvas of [rear.current, center.current, front.current]) layers.push(renderer(canvas))
    } catch {
      layers.forEach((layer) => layer.dispose())
      setAvailable(false)
      return
    }

    const [rearScene, earthScene, frontScene] = [new T.Scene(), new T.Scene(), new T.Scene()]
    const camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 40)
    camera.position.z = 15
    const studio = [addStudioLights(rearScene), addStudioLights(frontScene)]
    const orbits = makeOrbits()
    const stars = makeStars()
    rearScene.add(orbits.group, stars)
    let dirty = true
    const planet = createPlanet(earthScene, () => { dirty = true })
    const perform = buildChoreography(rearScene, frontScene)
    const landmarks = createLandmarks(rearScene, frontScene, () => { dirty = true })
    const initial = locate(progress.get())
    let active = initial.city
    let phase = initial.phase
    let width = 0
    let height = 0
    let scale = 100
    let aspect = 1
    let frame = 0
    let lastTime: number | undefined
    let lastReduced = reducedRef.current
    let seconds = 0
    let dragging: { id: number; x: number; y: number; touch: boolean } | undefined
    let yaw = 0
    let pitch = 0
    const userRotation = new T.Quaternion()
    const target = new T.Quaternion()
    const euler = new T.Euler(0, 0, 0, 'YXZ')
    const rotated = new T.Vector3()
    const screen = new T.Vector3()
    const markerPositions = geography.map(() => ({ x: 0, y: 0, angle: 0, distant: false }))
    const orbitTint = tints[0].clone()
    const previousMarkers: string[] = []
    planet.earth.quaternion.copy(viewpoints[active])

    function resize() {
      const w = surface.clientWidth
      const h = surface.clientHeight
      if (!w || !h) return
      width = w
      height = h
      aspect = w / h
      const isMobile = w <= 600
      const opticalCenter = h * (isMobile ? 0.404 : 0.452)
      const diameter = isMobile
        ? Math.min(w * 0.748, h * 0.392, 392)
        : Math.min(w * 0.61, h * 0.527, 568)
      scale = diameter / (2 * earthRadius)
      camera.left = -w / (2 * scale)
      camera.right = w / (2 * scale)
      camera.top = opticalCenter / scale
      camera.bottom = (opticalCenter - h) / scale
      camera.updateProjectionMatrix()
      const ratio = Math.min(window.devicePixelRatio || 1, w < 650 ? 1.65 : 1.45)
      for (const layer of layers) {
        layer.setPixelRatio(ratio)
        layer.setSize(w, h, false)
      }
      stars.material.uniforms.uRatio.value = ratio
      surface.style.setProperty('--earth-size', `${diameter}px`)
      surface.style.setProperty('--earth-top', `${opticalCenter}px`)
      dirty = true
    }

    function recenter() {
      yaw = 0
      pitch = 0
      dirty = true
    }

    function startDrag(event: PointerEvent) {
      if (dragging || event.button !== 0) return
      dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, touch: event.pointerType === 'touch' }
      handle.setPointerCapture(event.pointerId)
      handle.dataset.dragging = ''
    }

    function drag(event: PointerEvent) {
      if (dragging?.id !== event.pointerId) return
      const dx = event.clientX - dragging.x
      const dy = event.clientY - dragging.y
      yaw = (yaw + dx / scale * 0.68) % (2 * Math.PI)
      if (!dragging.touch) pitch = T.MathUtils.clamp(pitch + dy / scale * 0.68, -1.5, 1.5)
      dragging.x = event.clientX
      dragging.y = event.clientY
      dirty = true
    }

    function endDrag(event: PointerEvent) {
      if (dragging?.id !== event.pointerId) return
      if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
      dragging = undefined
      delete handle.dataset.dragging
    }

    function placeMarkers() {
      for (const [i, point] of geography.entries()) {
        rotated.copy(point).applyQuaternion(planet.earth.quaternion)
        const angle = Math.atan2(rotated.y, rotated.x)
        const distant = rotated.z < 0
        const radius = earthRadius * (1 + 0.056 * T.MathUtils.smoothstep(-rotated.z, 0, 0.16))
        if (distant) rotated.set(Math.cos(angle), Math.sin(angle), 0)
        screen.copy(rotated).multiplyScalar(radius).project(camera)
        const position = markerPositions[i]
        position.x = (screen.x + 1) * width * 0.5
        position.y = (1 - screen.y) * height * 0.5
        position.distant = distant
        position.angle = angle
      }
      for (const [i, position] of markerPositions.entries()) {
        const button = markers.current[i]
        if (!button) continue
        let separation = 0
        if (i !== active) {
          for (const [j, other] of markerPositions.entries()) {
            if (j === i || (j > i && j !== active)) continue
            const distance = Math.hypot(other.x - position.x, other.y - position.y)
            separation = Math.max(separation, 1 - T.MathUtils.smoothstep(distance, 9, 31))
          }
        }
        const shift = 21 * separation
        const x = position.x + shift * Math.cos(position.angle)
        const y = position.y - shift * Math.sin(position.angle)
        const value = `${x.toFixed(1)},${y.toFixed(1)},${position.distant},${i === active}`
        if (previousMarkers[i] === value) continue
        previousMarkers[i] = value
        button.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`
        button.toggleAttribute('data-distant', position.distant)
        button.toggleAttribute('data-active', i === active)
        button.setAttribute('aria-current', i === active ? 'location' : 'false')
        button.style.visibility = 'visible'
      }
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick)
      const lowMotion = reducedRef.current
      if (lowMotion && !dirty && lastReduced === lowMotion) return
      const dt = lastTime === undefined ? 1 / 60 : Math.min((now - lastTime) / 1000, 0.09)
      lastTime = now
      lastReduced = lowMotion
      dirty = false
      if (!lowMotion) seconds += dt
      const onTrack = locate(progress.get())
      if (onTrack.city !== active) {
        active = onTrack.city
        recenter()
      }
      phase = onTrack.phase

      euler.set(pitch, yaw, 0, 'YXZ')
      userRotation.setFromEuler(euler)
      target.copy(viewpoints[active]).premultiply(userRotation)
      planet.earth.quaternion.slerp(target, lowMotion ? 1 : 1 - Math.exp(-dt * (dragging ? 22 : 4.25)))
      const paletteResponse = lowMotion ? 1 : 1 - Math.exp(-dt * 3.25)
      planet.paint(active, phase, lowMotion ? 0 : seconds, paletteResponse)
      orbitTint.lerp(tints[active], paletteResponse)
      orbits.materials.forEach((material) => material.color.copy(orbitTint))
      orbits.group.rotation.z = lowMotion ? 0 : Math.sin(seconds * 0.111 + progress.get() * 1.28) * 0.054
      orbits.group.scale.setScalar(T.MathUtils.lerp(0.75, 1, T.MathUtils.clamp((aspect - 0.55) / 0.95, 0, 1)))
      for (const { key, rim } of studio) {
        key.color.lerp(keyTints[active], paletteResponse)
        rim.color.lerp(rimTints[active], paletteResponse)
      }
      perform(active, phase, seconds, dt, aspect, lowMotion)
      landmarks.update(cities[active].name, phase, lowMotion, camera, width)
      placeMarkers()
      layers[0].render(rearScene, camera)
      layers[1].render(earthScene, camera)
      layers[2].render(frontScene, camera)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(surface)
    const unsubscribe = progress.on('change', () => { dirty = true })
    surface.addEventListener('recenter-earth', recenter)
    handle.addEventListener('pointerdown', startDrag)
    handle.addEventListener('pointermove', drag)
    handle.addEventListener('pointerup', endDrag)
    handle.addEventListener('pointercancel', endDrag)
    handle.addEventListener('lostpointercapture', endDrag)
    resize()
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      unsubscribe()
      surface.removeEventListener('recenter-earth', recenter)
      handle.removeEventListener('pointerdown', startDrag)
      handle.removeEventListener('pointermove', drag)
      handle.removeEventListener('pointerup', endDrag)
      handle.removeEventListener('pointercancel', endDrag)
      handle.removeEventListener('lostpointercapture', endDrag)
      planet.dispose()
      landmarks.dispose()
      for (const scene of [rearScene, earthScene, frontScene]) disposeScene(scene)
      layers.forEach((layer) => layer.dispose())
    }
  }, [progress, stage])

  return (
    <>
      <canvas ref={rear} className="scene-canvas scene-rear" aria-hidden="true" />
      <canvas ref={center} className="scene-canvas scene-earth" aria-hidden="true" />
      <canvas ref={front} className="scene-canvas scene-front" aria-hidden="true" />
      {available ? (
        <>
          <div className="earth-grip" ref={grip} />
          <div className="earth-markers" role="group" aria-label="Cities on Earth">
            {cities.map((city, index) => (
              <button
                ref={(node) => { markers.current[index] = node }}
                className="earth-marker"
                key={city.name}
                type="button"
                aria-label={`Go to ${city.name} on Earth`}
                onClick={() => navigate(index)}
              >
                <span className="geo-pip" />
                <span className="geo-tooltip" aria-hidden="true">{city.name}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="earth-unavailable" role="status">The 3D globe needs WebGL 2.</p>
      )}
    </>
  )
}
