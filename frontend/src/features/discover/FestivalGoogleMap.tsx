import { useEffect, useMemo, useRef, useState } from 'react'
import { festivalPosition, type Festival } from './festivals'
import { googleMapsConfigured, googleMapsMapId, loadGoogleMaps } from './googleMaps'
import { regions, type RegionId } from './regions'

const koreaBounds = { north: 38.7, south: 33, west: 124.4, east: 131.95 }

export type FestivalSelection = { festival: Festival; focusMap: boolean }

type Props = {
  active: boolean
  festivals: readonly Festival[]
  regionalFestivals: readonly Festival[]
  regionId: RegionId
  selection: FestivalSelection | null
  onSelect: (festival: Festival) => void
  onSelectRegion: (id: RegionId) => void
}

type MapInstance = {
  map: google.maps.Map
  AdvancedMarkerElement: typeof google.maps.marker.AdvancedMarkerElement
}

type Marker = {
  festival: Festival
  marker: google.maps.marker.AdvancedMarkerElement
  pin: HTMLSpanElement
}

export default function FestivalGoogleMap({ active, festivals, regionalFestivals, regionId, selection, onSelect, onSelectRegion }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const markersRef = useRef<Marker[]>([])
  const [instance, setInstance] = useState<MapInstance | null>(null)
  const [mapError, setMapError] = useState<string | null>(null)

  const locations = useMemo(() => festivals.flatMap((festival) => {
    const position = festivalPosition(festival)
    return position ? [{ festival, position }] : []
  }), [festivals])
  const regionalSet = useMemo(() => new Set(regionalFestivals), [regionalFestivals])

  useEffect(() => {
    const container = containerRef.current
    if (!googleMapsConfigured || !container) return

    let disposed = false
    let authFailed = false
    const mapsWindow = window as Window & { gm_authFailure?: () => void }
    const previousAuthFailure = mapsWindow.gm_authFailure
    const handleAuthFailure = () => {
      authFailed = true
      if (!disposed) setMapError('Google Maps 인증에 실패했습니다. API 키와 사이트 제한 설정을 확인해 주세요.')
      previousAuthFailure?.()
    }
    mapsWindow.gm_authFailure = handleAuthFailure

    void loadGoogleMaps().then(([{ Map }, { AdvancedMarkerElement }]) => {
      if (disposed || authFailed) return
      const map = new Map(container, {
        center: { lat: 36.1, lng: 127.9 },
        zoom: 6,
        mapId: googleMapsMapId,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: 'cooperative',
      })
      setInstance({ map, AdvancedMarkerElement })
    }).catch(() => {
      if (!disposed) setMapError('Google Maps를 불러오지 못했습니다. 잠시 후 페이지를 다시 열어 주세요.')
    })

    return () => {
      disposed = true
      if (mapsWindow.gm_authFailure === handleAuthFailure) mapsWindow.gm_authFailure = previousAuthFailure
      container.replaceChildren()
    }
  }, [])

  useEffect(() => {
    if (!instance || mapError) return
    const markers = locations.map(({ festival, position }) => {
      const pin = document.createElement('span')
      pin.className = 'festival-map-pin'
      const marker = new instance.AdvancedMarkerElement({
        map: instance.map,
        position,
        anchorLeft: '-50%',
        anchorTop: '-50%',
        title: festival.name?.trim() || '이름 미등록 축제',
        gmpClickable: true,
      })
      marker.append(pin)
      const handleClick = () => onSelect(festival)
      marker.addEventListener('gmp-click', handleClick)
      return { festival, marker, pin, handleClick }
    })
    markersRef.current = markers

    return () => {
      for (const { marker, handleClick } of markers) {
        marker.removeEventListener('gmp-click', handleClick)
        marker.map = null
      }
      markersRef.current = []
    }
  }, [instance, locations, mapError, onSelect])

  useEffect(() => {
    for (const { festival, marker, pin } of markersRef.current) {
      const selected = selection?.festival === festival
      const inRegion = regionalSet.has(festival)
      pin.dataset.state = selected ? 'selected' : inRegion ? 'regional' : 'muted'
      marker.zIndex = selected ? 3 : inRegion ? 2 : 1
    }
  }, [instance, locations, onSelect, regionalSet, selection])

  useEffect(() => {
    if (!active || !instance || mapError) return
    if (!selection) {
      instance.map.fitBounds(koreaBounds, 24)
      return
    }

    const position = selection.focusMap && festivalPosition(selection.festival)
    if (position) {
      instance.map.setZoom(13)
      instance.map.panTo(position)
    }
  }, [active, instance, mapError, regionId, selection])

  return (
    <section className="discover-map festival-google-map" aria-labelledby="festival-map-title">
      <div className="discover-map-header festival-map-heading">
        <div>
          <h2 id="festival-map-title">전국 축제 지도</h2>
          <p>마커를 누르면 오른쪽 패널에서 축제 정보를 볼 수 있습니다.</p>
        </div>
        <label className="festival-map-region">
          <span>강조 지역</span>
          <select value={regionId} onChange={(event) => onSelectRegion(event.target.value as RegionId)}>
            {regions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      </div>

      {!googleMapsConfigured && <p className="festival-map-message" role="status">Google Maps API 키와 Map ID가 설정되면 축제 지도를 사용할 수 있습니다.</p>}
      {mapError && <p className="festival-map-message" role="alert">{mapError}</p>}
      {googleMapsConfigured && !mapError && !instance && <p className="festival-map-message" role="status">축제 지도를 불러오는 중입니다.</p>}
      {googleMapsConfigured && <div className="festival-map-canvas" ref={containerRef} hidden={Boolean(mapError)} aria-label="Google Maps 전국 축제 지도" />}
      {instance && !mapError && (
        <p className="discover-map-caption">전국 {locations.length}곳 · 강조 지역 {locations.filter(({ festival }) => regionalSet.has(festival)).length}곳</p>
      )}
    </section>
  )
}
