import { useMemo, useRef } from 'react'

/**
 * Shows email HTML safely:
 * - sandboxed iframe without allow-scripts: no JavaScript, no forms, no popups
 * - Content-Security-Policy blocks every remote resource, so tracking pixels never load
 * - link clicks are intercepted and shown to the user instead of being opened
 */
export default function SafeHtml({ html, revealHidden = false, onLinkClick }) {
  const ref = useRef(null)

  const srcDoc = useMemo(() => {
    const cleaned = (html || '').replace(/<meta[^>]*>/gi, '').replace(/<base[^>]*>/gi, '')
    const reveal = revealHidden
      ? `*{visibility:visible!important;opacity:1!important;max-height:none!important}
         body *{display:revert!important}
         [style*="font-size"]{font-size:13px!important}
         [style*="color"]{color:#b91c1c!important}`
      : ''
    return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">
<style>body{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;font-size:14px;line-height:1.5;color:#0f172a;margin:0;padding:2px;overflow-wrap:anywhere}
img{max-width:100%}a{color:#4f46e5;cursor:pointer}${reveal}</style></head><body>${cleaned}</body></html>`
  }, [html, revealHidden])

  function onLoad() {
    const frame = ref.current
    const doc = frame?.contentDocument
    if (!doc) return
    doc.addEventListener('click', (e) => {
      const link = e.target.closest?.('a')
      if (link) {
        e.preventDefault()
        onLinkClick?.(link.getAttribute('href') || '', link.textContent || '')
      }
    })
    frame.style.height = `${Math.min(doc.documentElement.scrollHeight + 12, 5000)}px`
  }

  return (
    <iframe
      ref={ref}
      title="Email content"
      sandbox="allow-same-origin"
      srcDoc={srcDoc}
      onLoad={onLoad}
      className="w-full border-0"
      style={{ height: 240 }}
    />
  )
}
