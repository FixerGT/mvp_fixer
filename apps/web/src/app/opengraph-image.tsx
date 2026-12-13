import { ImageResponse } from 'next/og'

export const alt = 'Fixer · Limpieza de casas en Guatemala'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function ImagenSocial() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 80,
          background: '#3b33e6',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 120, fontWeight: 800 }}>Fixer</div>
        <div style={{ fontSize: 52, marginTop: 24 }}>Limpieza de casas en Guatemala</div>
        <div style={{ fontSize: 34, marginTop: 24, opacity: 0.9 }}>Precio fijo · Pago con tarjeta · Personal verificado</div>
      </div>
    ),
    size,
  )
}
