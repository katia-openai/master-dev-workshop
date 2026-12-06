export const cities = [
  {
    name: 'Tokyo',
    season: 'Spring',
    latitude: 35.6762,
    longitude: 139.6503,
    copy: 'The city exhales in pink light, where tradition rises and tomorrow quietly takes shape.',
    solar: 0.015,
    accent: '#ffc4ae',
    sky: '#2c182c',
    haze: '#543044',
    wash: '#49313d',
    sun: [-0.82, 0.51, 0.48],
    rim: '#f191a2',
    light: '#ffd0b7',
    earth: '#abacc7',
    exposure: 0.87,
    clouds: 0.67,
    night: 1.23,
  },
  {
    name: 'Cairo',
    season: 'Summer',
    latitude: 30.0444,
    longitude: 31.2357,
    copy: 'Light becomes architecture, casting the river, stone and sky in molten gold.',
    solar: 0.25,
    accent: '#ffce8e',
    sky: '#292013',
    haze: '#614021',
    wash: '#423322',
    sun: [-0.54, 0.7, 0.78],
    rim: '#e6a35d',
    light: '#ffcf87',
    earth: '#c0af90',
    exposure: 1.03,
    clouds: 0.52,
    night: 0.83,
  },
  {
    name: 'Paris',
    season: 'Autumn',
    latitude: 48.8566,
    longitude: 2.3522,
    copy: 'The afternoon folds into bronze, glass and the slow choreography of fallen leaves.',
    solar: 0.5,
    accent: '#f9cf99',
    sky: '#242017',
    haze: '#4a3b23',
    wash: '#3e3428',
    sun: [0.02, 0.84, 1.06],
    rim: '#dec591',
    light: '#ffe2ad',
    earth: '#c2b9a5',
    exposure: 1.1,
    clouds: 0.61,
    night: 0.69,
  },
  {
    name: 'New York',
    season: 'Late Autumn',
    latitude: 40.7128,
    longitude: -74.006,
    copy: 'Steel catches the final coral light as the first snow edits the city into silence.',
    solar: 0.75,
    accent: '#ffb29d',
    sky: '#281823',
    haze: '#562c37',
    wash: '#392a3e',
    sun: [0.8, 0.40, 0.5],
    rim: '#ff917e',
    light: '#ffa799',
    earth: '#a2adc7',
    exposure: 0.82,
    clouds: 0.76,
    night: 1.3,
  },
  {
    name: 'Ushuaia',
    season: 'Deep Winter',
    latitude: -54.8019,
    longitude: -68.303,
    copy: 'At the end of the continent, ice, wind and southern light move as one.',
    solar: 0.985,
    accent: '#bce7e9',
    sky: '#101f35',
    haze: '#244b63',
    wash: '#263d52',
    sun: [0.91, -0.09, 0.19],
    rim: '#91d7f9',
    light: '#edd5d0',
    earth: '#9bb8e0',
    exposure: 0.76,
    clouds: 0.86,
    night: 1.55,
  },
] as const

export type CityName = (typeof cities)[number]['name']

export const momentsPerCity = 5
export const totalMoments = cities.length * momentsPerCity

export function locate(progress: number) {
  const position = Math.max(0, Math.min(1, progress)) * cities.length
  const city = Math.min(cities.length - 1, Math.floor(position))
  return { city, phase: position - city }
}

const landingPhases = [0.065, 0.128, 0.128, 0.115, 0.132] as const

export function cityLanding(index: number) {
  return (index + landingPhases[index]) / cities.length
}
