import { ImageResponse } from 'next/og'

// Maskable icon: logo fills the full canvas (no border-radius cutoff)
// The "safe zone" is the inner 80% circle — keep the arrow clearly inside
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 512,
          height: 512,
          background: '#10b981',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg
          width="280"
          height="280"
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
          <polyline points="16 17 22 17 22 11" />
        </svg>
      </div>
    ),
    { width: 512, height: 512 },
  )
}
