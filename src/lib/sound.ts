let context: AudioContext | null = null

/** Browsers only allow sound after a tap or key press, so call this from one. */
export function unlockSound(): void {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
  } catch {
    // No audio support: the on-screen message still appears.
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/**
 * Plays the end-of-phase sound. With several tabs open they all reach the end together,
 * so the first tab that is allowed to make sound takes a lock and the others stay quiet.
 */
export async function playChime(phaseId: string): Promise<void> {
  unlockSound()
  const audio = context
  if (!audio) return
  await Promise.race([audio.resume(), wait(500)])
  if (audio.state !== 'running') return
  if (!navigator.locks) return playNotes(audio)
  await navigator.locks.request(`mpj:chime:${phaseId}`, { ifAvailable: true }, async (lock) => {
    if (!lock) return
    playNotes(audio)
    await wait(5000)
  })
}

/** Three soft rising notes. */
function playNotes(audio: AudioContext): void {
  const start = audio.currentTime + 0.05
  ;[523.25, 659.25, 783.99].forEach((frequency, i) => {
    const at = start + i * 0.35
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.1)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(at)
    oscillator.stop(at + 1.2)
  })
}
