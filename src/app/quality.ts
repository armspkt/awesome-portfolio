// Reduce resolution quickly under load, but require three stable windows before retrying.
export function qualitySampler() {
  let elapsed = 0
  let frames = 0
  let fast = 0
  let stable = 0
  let quality = 1
  return (delta: number) => {
    if (delta <= 0 || delta > 0.1) return quality
    elapsed += delta
    frames++
    if (delta < 0.011) fast++
    if (elapsed < 1.5) return quality

    const target = fast > frames / 3 ? 120 : 60
    const rate = frames / elapsed
    elapsed = frames = fast = 0
    stable = rate >= target * 0.97 ? stable + 1 : 0
    if (rate < target * 0.88) quality = quality > 0.8 ? 0.8 : 0.65
    if (stable === 3) {
      quality = quality < 0.8 ? 0.8 : 1
      stable = 0
    }
    return quality
  }
}
