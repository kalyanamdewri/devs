export function trace(i: number, t: number) {
  const carrier = Math.cos(.57*i - .73*t)
  const wave = Math.sin(.12*i + .63*t)
  const envelope = Math.exp(-.00053*(i-60)**2)
  return carrier * wave * envelope
}
