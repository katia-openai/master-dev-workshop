import * as T from 'three'
import { cities } from './cities'

export const earthRadius = 2.25
export const atmosphereRadius = earthRadius * 1.048

const vertex = `
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const surfaceFragment = `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  uniform vec3 uRim;
  uniform vec3 uLight;
  uniform vec3 uEarth;
  uniform float uExposure;
  uniform float uTime;
  uniform float uCloudCover;
  uniform float uNightPower;
  varying vec2 vUv;
  varying vec3 vNormal;

  void main() {
    vec3 normal = normalize(vNormal);
    float lightSide = dot(normal, uSun);
    float sunlight = smoothstep(-0.28, 0.72, lightSide);
    float twilight = exp(-abs(lightSide + 0.016) * 6.3);
    float horizon = 1.0 - clamp(normal.z, 0.0, 1.0);
    vec3 daylight = texture2D(uDay, vUv).rgb;
    float landLuma = dot(daylight, vec3(0.2126, 0.7152, 0.0722));
    float ocean = smoothstep(0.024, 0.104, daylight.b - daylight.r);
    daylight = mix(daylight, vec3(landLuma), 0.26);
    daylight = mix(daylight * vec3(1.15, 0.98, 0.88), daylight * vec3(0.73, 0.82, 1.09), ocean);
    vec3 col = daylight * (0.16 * uEarth + sunlight * (vec3(0.20) + uLight * 1.28) * uExposure);
    col += mix(vec3(0.016, 0.011, 0.025), vec3(0.010, 0.015, 0.034), ocean) * (0.8 - sunlight * 0.34);
    vec3 nightSample = texture2D(uNight, vUv).rgb;
    float lights = max(0.0, dot(nightSample, vec3(0.58, 0.35, 0.07)) - 0.019);
    col += vec3(1.0, 0.53, 0.25) * lights * (1.0 - smoothstep(-0.32, 0.62, lightSide)) * uNightPower * 1.22;
    vec2 cloudUV = vec2(fract(vUv.x + uTime * 0.0014), vUv.y);
    float clouds = smoothstep(0.14, 0.83, texture2D(uClouds, cloudUV).r) * uCloudCover;
    col = mix(col, mix(uEarth * 0.041, uLight * 0.55, sunlight), clouds * 0.61);
    vec3 halfVector = normalize(uSun + vec3(0.0, 0.0, 1.0));
    col += uLight * ocean * pow(max(0.0, dot(normal, halfVector)), 35.0) * 0.13;
    col += uRim * twilight * 0.024;
    col += mix(uEarth * 0.4, uRim, sunlight) * pow(horizon, 2.65) * (0.24 + sunlight * 0.55);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

const atmosphereFragment = `
  uniform vec3 uSun;
  uniform vec3 uRim;
  uniform vec3 uEarth;
  varying vec3 vNormal;
  void main() {
    vec3 normal = normalize(vNormal);
    float grazing = 1.0 - abs(normal.z);
    float lightSide = smoothstep(-0.67, 0.82, dot(normalize(vec3(normal.xy, 0.04)), uSun));
    float feather = smoothstep(0.0, 0.23, abs(normal.z));
    float fade = pow(grazing, 6.5) * feather * (0.26 + lightSide * 0.80);
    vec3 color = mix(uEarth * 0.46, uRim, lightSide * 0.94);
    gl_FragColor = vec4(color, fade);
    #include <colorspace_fragment>
  }
`

export function positionOnEarth(latitude: number, longitude: number) {
  const lat = T.MathUtils.degToRad(latitude)
  const lng = T.MathUtils.degToRad(longitude)
  // SphereGeometry puts Greenwich at +X and east at -Z.
  return new T.Vector3(Math.cos(lat) * Math.cos(lng), Math.sin(lat), -Math.cos(lat) * Math.sin(lng))
}

export function cityOrientation(radial: T.Vector3) {
  const east = new T.Vector3(0, 1, 0).cross(radial).normalize()
  const north = radial.clone().cross(east)
  const matrix = new T.Matrix4().makeBasis(east, north, radial).transpose()
  return new T.Quaternion().setFromRotationMatrix(matrix)
}

export function createPlanet(scene: T.Scene, invalidate: () => void) {
  const first = cities[0]
  const loader = new T.TextureLoader()
  const load = (name: string, colorSpace: T.ColorSpace = T.NoColorSpace) => {
    const texture = loader.load(`${import.meta.env.BASE_URL}earth/${name}.jpg`, invalidate)
    texture.colorSpace = colorSpace
    texture.anisotropy = 4
    return texture
  }
  const textures = [load('daymap', T.SRGBColorSpace), load('nightmap', T.SRGBColorSpace), load('clouds')]
  const palette = cities.map((city) => ({
    sun: new T.Vector3(...city.sun).normalize(),
    rim: new T.Color(city.rim),
    light: new T.Color(city.light),
    earth: new T.Color(city.earth),
    exposure: city.exposure,
    clouds: city.clouds,
    night: city.night,
  }))
  const initial = palette[0]
  const uniforms = {
    uDay: { value: textures[0] },
    uNight: { value: textures[1] },
    uClouds: { value: textures[2] },
    uSun: { value: initial.sun.clone() },
    uRim: { value: initial.rim.clone() },
    uLight: { value: initial.light.clone() },
    uEarth: { value: initial.earth.clone() },
    uExposure: { value: first.exposure as number },
    uCloudCover: { value: first.clouds as number },
    uNightPower: { value: first.night as number },
    uTime: { value: 0 },
  }
  const geometry = new T.SphereGeometry(earthRadius, 108, 72)
  const earth = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: surfaceFragment }))
  const atmosphere = new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: atmosphereFragment,
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
  }))
  atmosphere.scale.setScalar(atmosphereRadius / earthRadius)
  scene.add(earth, atmosphere)
  const sunTarget = new T.Vector3()
  const rimTarget = new T.Color()
  const lightTarget = new T.Color()
  const snowLight = new T.Color('#e7c4ca')
  const snowRim = new T.Color('#c497c3')

  function paint(index: number, phase: number, seconds: number, response: number) {
    const color = palette[index]
    const lightArc = (phase - 0.5) * 0.27
    sunTarget.copy(color.sun)
    sunTarget.x += lightArc
    sunTarget.z += Math.sin(phase * Math.PI) * 0.10
    uniforms.uSun.value.lerp(sunTarget.normalize(), response).normalize()
    const snowfall = index === 3 ? T.MathUtils.smootherstep(phase, 0.32, 0.94) : 0
    uniforms.uRim.value.lerp(rimTarget.copy(color.rim).lerp(snowRim, snowfall * 0.73), response)
    uniforms.uLight.value.lerp(lightTarget.copy(color.light).lerp(snowLight, snowfall * 0.60), response)
    uniforms.uEarth.value.lerp(color.earth, response)
    uniforms.uExposure.value = T.MathUtils.lerp(uniforms.uExposure.value, color.exposure, response)
    uniforms.uCloudCover.value = T.MathUtils.lerp(uniforms.uCloudCover.value, color.clouds + snowfall * 0.15, response)
    uniforms.uNightPower.value = T.MathUtils.lerp(uniforms.uNightPower.value, color.night, response)
    uniforms.uTime.value = seconds
  }

  return { earth, paint, dispose: () => textures.forEach((texture) => texture.dispose()) }
}
