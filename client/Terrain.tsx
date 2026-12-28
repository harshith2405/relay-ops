import { memo } from 'react'

// A decorative contour landscape, separate from the measured charts.
export const Terrain = memo(function Terrain() {
  const ridges = Array.from({ length: 52 }, (_, i) => {
    const t = i / 51
    return Array.from({ length: 137 }, (_, j) => {
      const x = j * 5,
        u = x + 80 * t
      const peak = (center: number, width: number) => Math.exp(-(((u - center) / width) ** 2))
      const y =
        192 +
        t * 100 -
        peak(420, 85) * (123 - 102 * t) -
        peak(300, 100) * (58 - 20 * t) -
        peak(670, 120) * (117 - 20 * t) +
        Math.sin(x / 38 + t * 5) * 12 +
        Math.sin(x / 83 - t * 6) * 19 +
        Math.cos(x / 21 + t * 8) * 4
      return x + ',' + y.toFixed(1)
    })
  })
  return (
    <svg className="terrain" aria-hidden="true" viewBox="0 0 680 240" preserveAspectRatio="none">
      <defs>
        <linearGradient id="mist" x2="0" y2="1">
          <stop stopColor="#b59bff" />
          <stop offset=".48" stopColor="#815bff" />
          <stop offset="1" stopColor="#4020b1" />
        </linearGradient>
        <linearGradient id="sun" x2="0.3" y2="1">
          <stop stopColor="#fff1c5" />
          <stop offset=".54" stopColor="#ffaf98" />
          <stop offset="1" stopColor="#ec71b0" />
        </linearGradient>
        <radialGradient id="sky">
          <stop stopColor="#ff918a" stopOpacity=".54" />
          <stop offset=".45" stopColor="#a75bfd" stopOpacity=".35" />
          <stop offset="1" stopColor="#6243da" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="495" cy="100" rx="310" ry="210" fill="url(#sky)" />
      {Array.from({ length: 80 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 157) % 677}
          cy={(i * i * 41) % 159}
          r={i % 7 === 0 ? 1 : 0.55}
          opacity={0.25 + (i % 4) * 0.14}
          fill="white"
        />
      ))}
      <circle className="sun" cx="501" cy="92" r="54" fill="url(#sun)" />
      <g className="moon">
        <circle cx="515" cy="80" r="48" fill="#dbecff" opacity=".08" />
        <path d="M521 39A42 42 0 1 0 555 93A40 40 0 0 1 521 39" fill="#e8efff" />
        <path
          fill="white"
          d="M568 30q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10M477 31q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6"
        />
      </g>
      <path d={'M' + ridges[0].join(' L') + 'V310H0Z'} fill="#281e69" />
      {ridges.map((points, i) => (
        <polyline
          key={i}
          points={points.join(' ')}
          stroke={i === 0 ? '#e4cdff' : 'url(#mist)'}
          strokeWidth={i === 0 ? 1.6 : 1}
          opacity={1 - i * 0.008}
          fill="none"
        />
      ))}
      {ridges[0].map(
        (_, i) =>
          i % 2 === 0 && (
            <polyline
              key={i}
              points={ridges.map((r) => r[i]).join(' ')}
              stroke="#a48cff"
              opacity=".28"
              strokeWidth=".65"
              fill="none"
            />
          ),
      )}
    </svg>
  )
})
