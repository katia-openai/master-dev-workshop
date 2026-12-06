import { motion, useSpring, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { cities } from './cities'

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
      <path d="M5 21h26M11 21a7 7 0 0 1 14 0M18 8v3m-8.5.5 2.2 2.2m14.8-2.2-2.2 2.2" />
      {kind === 'set' && <path d="M10 25h16m-13 3h10" />}
    </svg>
  )
}

export function SolarCourse({ progress, active, navigate, reduced }: {
  progress: MotionValue<number>
  active: number
  navigate: (index: number) => void
  reduced: boolean
}) {
  const eased = useSpring(progress, { stiffness: 150, damping: 30, mass: 0.36 })
  const t = useTransform(reduced ? progress : eased, [0, 0.214, 0.414, 0.614, 0.964, 1], [0.015, 0.25, 0.5, 0.75, 0.985, 1])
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
