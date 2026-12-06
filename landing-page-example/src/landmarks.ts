import * as T from 'three'
import type { CityName } from './cities'
import { atmosphereRadius, earthRadius } from './planet'

type Landmark = {
  city: CityName
  asset: string
  entryPoint: number
  focalPoint: number
  exitPoint: number
  scale: number
  direction: -1 | 1
  orbitSize: { depth: number; lift: number }
  opacity: number
  focalHeight: number
}

const landmarks: readonly Landmark[] = [
  {
    city: 'Cairo', asset: 'giza-pyramids', entryPoint: 0.058, focalPoint: 0.215, exitPoint: 0.49,
    scale: 2.50, direction: -1, orbitSize: { depth: 3.8, lift: 1.83 }, opacity: 0.99, focalHeight: 1.07,
  },
  {
    city: 'Cairo', asset: 'great-sphinx', entryPoint: 0.445, focalPoint: 0.68, exitPoint: 0.921,
    scale: 2.42, direction: 1, orbitSize: { depth: 3.6, lift: 1.86 }, opacity: 0.99, focalHeight: 0.92,
  },
  {
    city: 'Paris', asset: 'eiffel-tower', entryPoint: 0.058, focalPoint: 0.213, exitPoint: 0.49,
    scale: 2.21, direction: -1, orbitSize: { depth: 3.8, lift: 1.96 }, opacity: 0.99, focalHeight: 1.51,
  },
  {
    city: 'Paris', asset: 'pont-alexandre-iii', entryPoint: 0.438, focalPoint: 0.665, exitPoint: 0.921,
    scale: 2.78, direction: 1, orbitSize: { depth: 4.25, lift: -2.01 }, opacity: 0.99, focalHeight: -1.67,
  },
  {
    city: 'New York', asset: 'empire-state-building', entryPoint: 0.074, focalPoint: 0.15, exitPoint: 0.347,
    scale: 2.17, direction: 1, orbitSize: { depth: 3.75, lift: 1.90 }, opacity: 0.99, focalHeight: 1.51,
  },
  {
    city: 'New York', asset: 'statue-of-liberty', entryPoint: 0.301, focalPoint: 0.457, exitPoint: 0.658,
    scale: 2.16, direction: -1, orbitSize: { depth: 3.85, lift: 1.93 }, opacity: 0.99, focalHeight: 1.46,
  },
  {
    city: 'New York', asset: 'brooklyn-bridge', entryPoint: 0.614, focalPoint: 0.764, exitPoint: 0.913,
    scale: 2.75, direction: 1, orbitSize: { depth: 4.25, lift: -2.01 }, opacity: 0.99, focalHeight: -1.66,
  },
  {
    city: 'Ushuaia', asset: 'les-eclaireurs-lighthouse', entryPoint: 0.058, focalPoint: 0.212, exitPoint: 0.498,
    scale: 2.08, direction: -1, orbitSize: { depth: 3.65, lift: 1.94 }, opacity: 0.99, focalHeight: 1.44,
  },
  {
    city: 'Ushuaia', asset: 'end-of-the-world-train', entryPoint: 0.449, focalPoint: 0.692, exitPoint: 0.939,
    scale: 2.72, direction: 1, orbitSize: { depth: 4.05, lift: -2.00 }, opacity: 0.99, focalHeight: -1.39,
  },
]

const layerThreshold = 0.24
const circumference = Math.PI * 2

export function createLandmarks(rear: T.Scene, front: T.Scene, invalidate: () => void) {
  const geometry = new T.PlaneGeometry()
  const loader = new T.TextureLoader()
  const sprites = landmarks.map((landmark) => {
    const sprite = {
      landmark,
      object: new T.Mesh(geometry, new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        alphaTest: 0.01,
      })),
      width: 0,
      height: 0,
    }
    const texture = loader.load(`${import.meta.env.BASE_URL}sprites/${landmark.asset}.webp`, ({ image }) => {
      const longestSide = Math.max(image.width, image.height)
      sprite.width = image.width / longestSide
      sprite.height = image.height / longestSide
      invalidate()
    })
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 8
    sprite.object.material.map = texture
    sprite.object.name = landmark.asset
    sprite.object.visible = false
    rear.add(sprite.object)
    return sprite
  })

  const projection = new T.Matrix4()

  function update(city: CityName, phase: number, reduced: boolean, camera: T.OrthographicCamera, viewportWidth: number) {
    const compact = 1 - T.MathUtils.smoothstep(viewportWidth, 540, 1170)

    for (const { landmark, object, width, height } of sprites) {
      const { entryPoint, focalPoint, exitPoint, orbitSize, direction } = landmark
      const unit = (phase - entryPoint) / (exitPoint - entryPoint)
      if (landmark.city !== city || width === 0 || unit <= 0 || unit >= 1) {
        object.visible = false
        if (object.parent !== rear) rear.add(object)
        continue
      }
      const lowLane = orbitSize.lift < 0
      const peakSize = landmark.scale * (1 - compact * (width > height ? 0.26 : 0.25))
      if (reduced) {
        // Keep the full silhouette legible in a fixed pose outside the atmosphere.
        object.visible = unit >= 0.20 && unit <= 0.80
        const size = peakSize * (1 - compact * 0.22)
        const halfWidth = size * width / 2
        const halfHeight = size * height / 2
        const x = Math.min(earthRadius + 0.78, camera.right - halfWidth - 0.22)
        const innerX = Math.max(0, x - halfWidth)
        const clearance = halfHeight + Math.sqrt(Math.max(0, (atmosphereRadius + 0.07) ** 2 - innerX ** 2))
        const y = Math.max(lowLane ? 1.62 : 1.53, clearance)
        object.position.set(direction * x, lowLane ? -y : y, -orbitSize.depth)
        object.rotation.set(0, 0, 0)
        object.scale.set(size * width, size * height, 1)
        object.material.opacity = landmark.opacity
        if (object.parent !== rear) rear.add(object)
        continue
      }

      object.visible = true
      // Retiming remains monotone and smooth through the focal point in either direction.
      const focal = (focalPoint - entryPoint) / (exitPoint - entryPoint)
      const turn = (unit + (0.42 - focal) * Math.sin(Math.PI * unit) / Math.sin(Math.PI * focal)) * circumference
      const lateral = Math.sin(turn)
      const sweep = Math.abs(lateral)
      const frontness = (1 - Math.cos(turn)) / 2
      const z = -Math.cos(turn) * orbitSize.depth
      const depthScale = 0.28 + 0.72 * frontness ** 0.96
      const edgeScale = 1 - compact * 0.12 * sweep ** 6
      const size = peakSize * depthScale * edgeScale
      const lift = orbitSize.lift + compact * (lowLane ? -0.06 : 0.18)
      const orbitY = landmark.focalHeight * frontness + (lift - landmark.focalHeight / 2) * sweep ** 2
      object.rotation.set(lateral * 0.10, -direction * lateral * 0.34, direction * lateral * (lowLane ? 0.018 : 0.075))
      object.scale.set(size * width, size * height, 1)

      // Project the rotated quad to get its displayed extents at this point on the orbit.
      projection.makeRotationFromEuler(object.rotation)
      const m = projection.elements
      const halfWidth = (Math.abs(m[0]) * object.scale.x + Math.abs(m[4]) * object.scale.y) / 2
      const halfHeight = (Math.abs(m[1]) * object.scale.x + Math.abs(m[5]) * object.scale.y) / 2
      const limb = atmosphereRadius + 0.10
      const limbPass = T.MathUtils.smoothstep(sweep, 0.70, 0.94)
      const outerLimit = Math.max(0, camera.right - halfWidth - 0.16)
      const innerLimit = Math.max(0, outerLimit - halfWidth)
      const verticalClearance = innerLimit >= limb ? 0 : halfHeight + Math.sqrt(limb ** 2 - innerLimit ** 2)
      const y = orbitY + Math.sign(lift) * limbPass * Math.max(0, verticalClearance - Math.abs(orbitY))
      const innerY = Math.max(0, Math.abs(y) - halfHeight)
      const clearance = halfWidth + Math.sqrt(Math.max(0, limb ** 2 - innerY ** 2))
      const orbitWidth = earthRadius + 0.31 + peakSize * width * (0.17 - compact * 0.115)
      const nominalX = Math.min(orbitWidth, outerLimit) * sweep
      const bypass = limbPass * Math.max(0, clearance - nominalX)
      const x = direction * Math.sign(lateral) * Math.min(outerLimit, nominalX + bypass)
      object.position.set(x, y, z)

      const covered = z < -layerThreshold && Math.hypot(Math.abs(x) + halfWidth, Math.abs(y) + halfHeight) < earthRadius - 0.06
      const hiddenFade = T.MathUtils.smoothstep(unit, 0, 0.10) * (1 - T.MathUtils.smoothstep(unit, 0.90, 1))
      object.material.opacity = landmark.opacity * (covered ? hiddenFade : 1)

      // At both thresholds the full quad clears the atmospheric limb. A jump may
      // sample beyond the threshold, but it crosses the same clear part of the path.
      if (z > layerThreshold && object.parent !== front) front.add(object)
      if (z < -layerThreshold && object.parent !== rear) rear.add(object)
    }
  }

  return {
    update,
    dispose: () => sprites.forEach(({ object }) => object.material.map?.dispose()),
  }
}
