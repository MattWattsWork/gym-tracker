export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled'

/**
 * Saves a file. On phones that can share files (iPhone) this opens the share sheet, where
 * "Save to Files" keeps it; downloads are unreliable in home-screen apps. Elsewhere, or if
 * sharing is refused, it falls back to a normal download.
 */
export async function saveFile(blob: Blob, filename: string): Promise<SaveOutcome> {
  const file = new File([blob], filename, { type: blob.type })
  const touch = window.matchMedia('(pointer: coarse)').matches

  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Any other refusal (e.g. NotAllowedError): fall through to a download.
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'downloaded'
}
