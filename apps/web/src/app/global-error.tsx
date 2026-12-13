'use client'

export default function ErrorGlobal({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-GT">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
        <main style={{ maxWidth: 480 }}>
          <h1 style={{ fontSize: 32 }}>Algo salió mal</h1>
          <p style={{ color: '#4a4a5a' }}>No pudimos abrir Fixer. Intenta de nuevo; si sigue igual, escríbenos a atencion@fixer.gt.</p>
          <button type="button" onClick={reset} style={{ minHeight: 44, padding: '0 20px', borderRadius: 999, border: 0, background: '#3b33e6', color: '#fff', fontWeight: 700 }}>
            Intentar de nuevo
          </button>
        </main>
      </body>
    </html>
  )
}
