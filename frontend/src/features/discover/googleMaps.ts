import { importLibrary, setOptions } from '@googlemaps/js-api-loader'

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
export const googleMapsMapId: string | undefined = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim()
export const googleMapsConfigured = Boolean(apiKey && googleMapsMapId)

let libraries: Promise<[google.maps.MapsLibrary, google.maps.MarkerLibrary]> | undefined

export function loadGoogleMaps() {
  if (!libraries) {
    setOptions({ key: apiKey, v: 'quarterly', language: 'ko', region: 'KR' })
    libraries = Promise.all([importLibrary('maps'), importLibrary('marker')])
  }
  return libraries
}
