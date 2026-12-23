/** Trigger a file download and defer URL revocation until the browser starts it. */
export function triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.rel = 'noopener'
    anchor.click()
    // Revoking in the same task can cancel a download the browser has not
    // started yet (Chromium 41380177, Mozilla 1282407).
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
