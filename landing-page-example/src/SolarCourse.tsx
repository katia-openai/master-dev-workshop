import { motion, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { cities, cityLanding } from './cities'

const width = 1000
const height = 126
const start = { x: 52, y: 106 }
const control = { x: 500, y: -76 }
const end = { x: 948, y: 106 }
const arc = 'M 52 106 Q 500 -76 948 106'

function pointAt(t: number) {
  const inverse = 1 - t
  return {
    x: inverse ** 2 * start.x + 2 * inverse * t * control.x + t ** 2 * end.x,
    y: inverse ** 2 * start.y + 2 * inverse * t * control.y + t ** 2 * end.y,
  }
}

function traveledArc(t: number) {
  const point = pointAt(t)
  // De Casteljau subdivision gives the exact quadratic prefix.
  const x = start.x + (control.x - start.x) * t
  const y = start.y + (control.y - start.y) * t
  return `M ${start.x} ${start.y} Q ${x} ${y} ${point.x} ${point.y}`
}

const stops = [0, cityLanding(1), cityLanding(2), cityLanding(3), 1]
const slopes = stops.slice(1).map((position, i) => (cities[i + 1].solar - cities[i].solar) / (position - stops[i]))
const tangents = [slopes[0], ...slopes.slice(1).map((slope, i) => 2 / (1 / slopes[i] + 1 / slope)), slopes.at(-1)!]

function solarPosition(progress: number) {
  const i = stops.slice(1).findIndex((stop) => progress <= stop)
  if (i < 0) return cities[cities.length - 1].solar
  const span = stops[i + 1] - stops[i]
  const t = (progress - stops[i]) / span
  const u = 1 - t
  return (1 + 2 * t) * u ** 2 * cities[i].solar + (3 - 2 * t) * t ** 2 * cities[i + 1].solar +
    span * (u ** 2 * t * tangents[i] - t ** 2 * u * tangents[i + 1])
}

function SunGlyph({ kind }: { kind: 'rise' | 'zenith' | 'set' }) {
  if (kind === 'zenith') {
    return (
      <svg className="sun-glyph" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="5.2" />
        <path d="M18 5v4m0 18v4M5 18h4m18 0h4M8.8 8.8l2.9 2.9m12.6 12.6 2.9 2.9m0-18.4-2.9 2.9M11.7 24.3l-2.9 2.9" />
      </svg>
    )
  }
  return (
    <svg className="sun-glyph" viewBox="0 0 36 36" aria-hidden="true">
      {kind === 'rise' ? (
        <path d="M4 24h28m-21 0a7 7 0 1 1 14 0M18 7v4M8.5 11l2.8 2.8m16.2-2.8-2.8 2.8M5 18l3 .7m23-.7-3 .7" />
      ) : (
        <path d="M4 20h28m-20.3 0a7.4 7.4 0 0 1 12.6 0M9 24h18m-15 4h12m-9 3h6" />
      )}
    </svg>
  )
}

export function SolarCourse({ progress, active, navigate }: {
  progress: MotionValue<number>
  active: number
  navigate: (index: number) => void
}) {
  const t = useTransform(progress, solarPosition)
  const trail = useTransform(t, traveledArc)
  const left = useTransform(t, (value) => `${pointAt(value).x / width * 100}%`)
  const top = useTransform(t, (value) => `${pointAt(value).y / height * 100}%`)

  return (
    <>
      <nav className="solar-course" aria-label="Cities along the solar course">
        <svg className="solar-arc" viewBox="0 0 1000 126" preserveAspectRatio="none" aria-hidden="true">
          <path d={arc} className="solar-track" vectorEffect="non-scaling-stroke" />
          <motion.path d={trail} className="solar-trail" vectorEffect="non-scaling-stroke" />
        </svg>
        <motion.span className="traveling-sun" style={{ left, top }} aria-hidden="true" />
        {cities.map((city, index) => {
          const { x, y } = pointAt(city.solar)
          const kind = index === 0 ? 'rise' : index === 2 ? 'zenith' : index === 4 ? 'set' : null
          return (
            <button
              key={city.name}
              className="solar-stop"
              type="button"
              style={{ left: `${x / width * 100}%`, top: `${y / height * 100}%` }}
              aria-current={active === index ? 'step' : undefined}
              aria-label={`${city.name}, ${city.season}`}
              onClick={() => navigate(index)}
            >
              {kind && <SunGlyph kind={kind} />}
              <span className="solar-dot" />
              <span className="solar-name">{city.name}</span>
              <span className="solar-season">{city.season}</span>
            </button>
          )
        })}
      </nav>
      <div className="journey-line" aria-hidden="true">
        <motion.div style={{ scaleX: progress }} />
      </div>
    </>
  )
}
