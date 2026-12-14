import { boundaries, mapHeight, mapWidth } from './korea-boundaries'
import { regions, type RegionId } from './regions'

const markerPositions: Record<RegionId, { point: [number, number]; label: [number, number] }> = {
  seoul: { point: [221, 125], label: [159, 112] },
  capital: { point: [237, 155], label: [167, 175] },
  gangwon: { point: [337, 105], label: [337, 78] },
  chungcheong: { point: [268, 218], label: [255, 193] },
  jeolla: { point: [227, 321], label: [219, 293] },
  gyeongsang: { point: [359, 259], label: [355, 231] },
  busan: { point: [398, 355], label: [463, 361] },
  jeju: { point: [185, 525], label: [250, 521] },
}

type Props = {
  selectedId: RegionId
  matchingIds: ReadonlySet<RegionId>
  onSelect: (id: RegionId) => void
}

export default function KoreaMap({ selectedId, matchingIds, onSelect }: Props) {
  return (
    <section className="discover-map" aria-labelledby="discover-map-title">
      <div className="discover-map-header">
        <h2 id="discover-map-title">대한민국 여행 지도</h2>
        <p>지도에서 지역을 선택해 보세요.</p>
      </div>

      <div className="discover-map-stage" role="group" aria-label="여행 지역 선택">
        <svg className="discover-map-drawing" viewBox={`0 0 ${mapWidth} ${mapHeight}`} aria-hidden="true">
          <defs>
            <linearGradient id="discover-land" x2="0.9" y2="1">
              <stop stopColor="var(--map-land-light)" />
              <stop offset="1" stopColor="var(--map-land)" />
            </linearGradient>
            <linearGradient id="discover-selected-land" x2="0.65" y2="1">
              <stop stopColor="var(--accent-soft)" />
              <stop offset="1" stopColor="var(--accent-primary)" />
            </linearGradient>
          </defs>

          <text className="discover-map-sea" x="77" y="268">서해</text>
          <text className="discover-map-sea" x="493" y="154">동해</text>
          <text className="discover-map-sea" x="359" y="475">남해</text>

          <g className="discover-map-land">
            {regions.map(({ id }) => (
              <g
                key={id}
                className="discover-map-region"
                data-selected={id === selectedId}
                data-muted={!matchingIds.has(id) && id !== selectedId}
                onClick={() => onSelect(id)}
              >
                {boundaries[id].map((path, index) => <path key={index} d={path} fillRule="evenodd" />)}
              </g>
            ))}
          </g>

          {regions.map(({ id }) => {
            const { point: [x, y], label: [labelX, labelY] } = markerPositions[id]
            const selected = id === selectedId

            return (
              <g key={id} className="discover-map-point" data-selected={selected} data-muted={!matchingIds.has(id) && !selected}>
                <line x1={x} y1={y} x2={labelX} y2={labelY} />
                {selected && <circle className="discover-map-halo" cx={x} cy={y} r="12" />}
                <circle cx={x} cy={y} r={selected ? 5 : 3.5} />
              </g>
            )
          })}
        </svg>

        {regions.map(({ id, name }) => {
          const [x, y] = markerPositions[id].label

          return (
            <button
              key={id}
              className="discover-map-marker"
              type="button"
              aria-controls="discover-region-panel"
              aria-pressed={id === selectedId}
              data-muted={!matchingIds.has(id) && id !== selectedId}
              style={{ left: `${(x / mapWidth) * 100}%`, top: `${(y / mapHeight) * 100}%` }}
              onClick={() => onSelect(id)}
            >
              <span>{name}</span>
            </button>
          )
        })}
      </div>

      <div className="discover-map-caption">
        <span className="discover-map-legend">선택 지역</span>
        <a href="https://www.geoboundaries.org/" rel="noreferrer" target="_blank">지도 데이터 · geoBoundaries</a>
      </div>
    </section>
  )
}
