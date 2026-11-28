/** Estrella de cuatro puntas (los destellos del logo) centrada en (cx, cy). */
export function destello(cx: number, cy: number, r: number): string {
  return `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`
}

/** Estrella de cinco puntas centrada en (cx, cy). */
export function estrella(cx: number, cy: number, r: number): string {
  const puntos: string[] = []
  for (let i = 0; i < 10; i++) {
    const radio = i % 2 === 0 ? r : r * 0.45
    const ang = (Math.PI / 5) * i - Math.PI / 2
    puntos.push(`${(cx + radio * Math.cos(ang)).toFixed(1)} ${(cy + radio * Math.sin(ang)).toFixed(1)}`)
  }
  return `M${puntos.join('L')}Z`
}
