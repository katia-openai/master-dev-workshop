import { AnimatePresence, motion, useIsPresent, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useCallback, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { cities, locate, totalMoments } from './cities'
import { EarthStage } from './EarthStage'
import { SolarCourse } from './SolarCourse'

function CityCopy({ city, reduced }: { city: (typeof cities)[number]; reduced: boolean }) {
  const present = useIsPresent()
  return (
    <motion.div
      className="story-copy"
      aria-hidden={!present}
      initial={reduced ? false : { opacity: 0, y: 9 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -7, transition: { duration: 0.17 } }}
      transition={{ duration: reduced ? 0 : 0.43, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="story-rule" aria-hidden="true" />
      <h2>{city.name}</h2>
      <p>{city.copy}</p>
    </motion.div>
  )
}

export default function App() {
  const track = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const reduced = useReducedMotion() === true
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (progress) => {
    setActive(locate(progress).city)
  })

  const navigate = useCallback((index: number, smooth = true) => {
    if (!track.current || !stage.current) return
    const distance = track.current.offsetHeight - stage.current.offsetHeight
    // Keep the target inside the opening pose, including after pixel rounding.
    const progress = (index + 0.07) / cities.length
    if (locate(scrollYProgress.get()).city === index) {
      stage.current.dispatchEvent(new Event('recenter-earth'))
    }
    window.scrollTo({ top: track.current.offsetTop + Math.round(distance * progress), behavior: !reduced && smooth ? 'smooth' : 'instant' })
  }, [reduced, scrollYProgress])

  const city = cities[active]
  const palette = {
    '--accent': city.accent,
    '--sky': city.sky,
    '--haze': city.haze,
    '--wash': city.wash,
  } as CSSProperties

  return (
    <main ref={track} className="journey" style={{ '--moments': totalMoments } as CSSProperties}>
      <div ref={stage} className="stage" style={palette}>
        <div className="skylight" aria-hidden="true" />
        <EarthStage progress={scrollYProgress} reduced={reduced} navigate={navigate} stage={stage} />
        <div className="grain" aria-hidden="true" />
        <header className="masthead">
          <h1>
            <svg viewBox="0 0 44 44" fill="none" aria-hidden="true">
              <circle cx="22" cy="22" r="11.8" />
              <ellipse cx="22" cy="22" rx="20.2" ry="6.2" transform="rotate(-36 22 22)" />
              <circle className="masthead-satellite" cx="34" cy="11" r="1.7" />
            </svg>
            One Turning World
          </h1>
          <p className="drag-hint">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 12a8 8 0 1 1 3.1 6.3M4 12l-2.5-2.5M4 12l3-2.1" />
            </svg>
            Drag to rotate
          </p>
        </header>

        <div className="story" aria-live="polite" aria-atomic="true">
          <AnimatePresence initial={false}>
            <CityCopy key={city.name} city={city} reduced={reduced} />
          </AnimatePresence>
        </div>

        <div className="scroll-hint" aria-hidden="true">
          <span>Scroll to travel</span>
          <svg viewBox="0 0 14 21" fill="none"><path d="M7 1v17m-4-4 4 4 4-4" /></svg>
        </div>
        <SolarCourse progress={scrollYProgress} active={active} navigate={navigate} reduced={reduced} />
      </div>
    </main>
  )
}
