import { useEffect, useRef, useState } from 'react'
import { BookOpen, Download, ExternalLink, FileText, Loader2, Sparkles, Upload, X } from 'lucide-react'
import { request } from '../pages/Projects'

async function dataUrlToFile(dataUrl, filename) {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  return new File([blob], filename, { type: 'image/png' })
}

export default function PaperFiguresModal({ open, onClose, onSelectFile, initialPdfFile = null }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [pageFilter, setPageFilter] = useState('all')
  const [dragOver, setDragOver] = useState(false)
  const [pickingId, setPickingId] = useState('')

  useEffect(() => {
    if (!open) return
    if (initialPdfFile && !result && !busy) {
      scanPdf(initialPdfFile)
    }
  }, [open, initialPdfFile])

  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  async function scanPdf(file) {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please select a PDF academic paper (.pdf).')
      return
    }
    setError('')
    setBusy(true)
    setPageFilter('all')
    try {
      const qs = new URLSearchParams({ filename: file.name })
      const res = await request(`pdf-figures?${qs}`, {
        method: 'POST',
        body: file,
        headers: { 'Content-Type': 'application/pdf' },
      })
      const data = await res.json()
      setResult(data)
    } catch (err) {
      setError(err.message || 'Could not scan PDF figures.')
    } finally {
      setBusy(false)
    }
  }

  async function openFigure(fig) {
    setPickingId(fig.id)
    try {
      const stem = (result?.filename || 'paper').replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '_')
      const file = await dataUrlToFile(fig.data_url, `${stem}_p${fig.page}_fig${fig.index}.png`)
      await onSelectFile?.(file)
      onClose?.()
    } catch (err) {
      setError(err.message || 'Could not open figure in Studio.')
    } finally {
      setPickingId('')
    }
  }

  const pages = result ? [...new Set((result.figures || []).map(f => f.page))] : []
  const shown = result
    ? (pageFilter === 'all' ? result.figures : result.figures.filter(f => f.page === Number(pageFilter)))
    : []

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Paper PDF Figure Extractor"
      onClick={e => { if (e.target === e.currentTarget) onClose?.() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1400,
        background: 'rgba(10, 12, 20, 0.62)', backdropFilter: 'blur(6px)',
        display: 'grid', placeItems: 'center', padding: '18px',
      }}
    >
      <div
        style={{
          width: 'min(96vw, 1040px)', maxHeight: '88vh',
          background: 'var(--fg-surface, #ffffff)',
          color: 'var(--fg-ink, #141824)',
          border: '1px solid var(--fg-border, #e2e5ed)',
          borderRadius: '18px', boxShadow: '0 24px 64px rgba(0,0,0,0.32)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
          padding: '16px 20px', borderBottom: '1px solid var(--fg-border, #e2e5ed)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: 34, height: 34, borderRadius: 10,
              background: 'rgba(91, 72, 162, 0.14)', color: 'var(--fg-accent, #5b48a2)',
              display: 'grid', placeItems: 'center',
            }}>
              <BookOpen size={18} />
            </div>
            <div>
              <strong style={{ display: 'block', fontSize: '15px' }}>Academic Paper Figure Extractor</strong>
              <span style={{ fontSize: '12px', color: 'var(--fg-muted, #5a6275)' }}>
                100% Python (PyMuPDF) · Automatically detects all graphs &amp; figures across PDF pages
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 12px',
                borderRadius: 9, border: '1px solid var(--fg-border, #e2e5ed)',
                background: 'var(--fg-surface-alt, #f4f5f8)', color: 'var(--fg-ink, #141824)',
                fontWeight: 600, fontSize: 12.5, cursor: 'pointer',
              }}
            >
              <Upload size={14} /> {result ? 'Load Another PDF' : 'Choose PDF Paper'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              style={{
                width: 34, height: 34, borderRadius: 9,
                border: '1px solid var(--fg-border, #e2e5ed)',
                background: 'transparent', color: 'var(--fg-ink, #141824)',
                display: 'grid', placeItems: 'center', cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; scanPdf(f) }}
          />
        </div>

        {/* Body */}
        <div
          style={{ padding: '18px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); scanPdf(e.dataTransfer.files?.[0]) }}
        >
          {error && (
            <div style={{
              padding: '10px 14px', borderRadius: 10,
              background: 'rgba(220, 38, 38, 0.1)', border: '1px solid rgba(220, 38, 38, 0.3)',
              color: '#dc2626', fontSize: 13, fontWeight: 500,
            }}>
              {error}
            </div>
          )}

          {busy && (
            <div style={{
              padding: '48px 20px', textAlign: 'center', display: 'flex',
              flexDirection: 'column', alignItems: 'center', gap: 12,
            }}>
              <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: 'var(--fg-accent, #5b48a2)' }} />
              <strong>Scanning PDF pages for graphs &amp; figures…</strong>
              <span style={{ fontSize: 12.5, color: 'var(--fg-muted, #5a6275)' }}>
                Python PyMuPDF is isolating vector plots, embedded figures, and captions.
              </span>
            </div>
          )}

          {!busy && !result && (
            <div
              onClick={() => inputRef.current?.click()}
              style={{
                border: `2px dashed ${dragOver ? 'var(--fg-accent, #5b48a2)' : 'var(--fg-border-strong, #c5ccd9)'}`,
                borderRadius: 14, padding: '48px 24px', textAlign: 'center', cursor: 'pointer',
                background: dragOver ? 'rgba(91, 72, 162, 0.08)' : 'var(--fg-surface-alt, #f4f5f8)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
              }}
            >
              <FileText size={34} style={{ color: 'var(--fg-accent, #5b48a2)' }} />
              <strong style={{ fontSize: 15 }}>Drop an academic PDF paper here, or click to browse</strong>
              <span style={{ fontSize: 12.5, color: 'var(--fg-muted, #5a6275)', maxWidth: 460 }}>
                Flowing Graphia will scan all pages, extract every detected graph and figure separately,
                and let you pick which one to open directly in Digitization Studio.
              </span>
            </div>
          )}

          {!busy && result && (
            <>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                flexWrap: 'wrap', gap: 10,
                padding: '10px 14px', borderRadius: 10,
                background: 'var(--fg-surface-alt, #f4f5f8)',
                border: '1px solid var(--fg-border, #e2e5ed)',
              }}>
                <span style={{ fontSize: 13 }}>
                  <strong>{result.filename}</strong> · Found <strong>{result.total}</strong> figure{result.total === 1 ? '' : 's'} across {result.scanned_pages} / {result.page_count} page{result.page_count === 1 ? '' : 's'}
                </span>
                {pages.length > 1 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setPageFilter('all')}
                      style={{
                        padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                        border: '1px solid var(--fg-border, #e2e5ed)',
                        background: pageFilter === 'all' ? 'var(--fg-accent, #5b48a2)' : 'var(--fg-surface, #fff)',
                        color: pageFilter === 'all' ? '#fff' : 'var(--fg-ink, #141824)',
                      }}
                    >
                      All ({result.total})
                    </button>
                    {pages.map(p => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPageFilter(String(p))}
                        style={{
                          padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                          border: '1px solid var(--fg-border, #e2e5ed)',
                          background: pageFilter === String(p) ? 'var(--fg-accent, #5b48a2)' : 'var(--fg-surface, #fff)',
                          color: pageFilter === String(p) ? '#fff' : 'var(--fg-ink, #141824)',
                        }}
                      >
                        Page {p}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {shown.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--fg-muted, #5a6275)', padding: '24px 0' }}>
                  No figures detected in this PDF.
                </p>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                  gap: '14px',
                }}>
                  {shown.map(fig => (
                    <div
                      key={fig.id}
                      style={{
                        borderRadius: 14, border: '1px solid var(--fg-border, #e2e5ed)',
                        background: 'var(--fg-surface-alt, #f4f5f8)',
                        overflow: 'hidden', display: 'flex', flexDirection: 'column',
                      }}
                    >
                      <div style={{
                        height: 175, background: '#ffffff', display: 'grid', placeItems: 'center',
                        padding: 8, borderBottom: '1px solid var(--fg-border, #e2e5ed)',
                      }}>
                        <img
                          src={fig.data_url}
                          alt={fig.caption || `Page ${fig.page} Figure ${fig.index}`}
                          style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                        />
                      </div>
                      <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 11.5 }}>
                          <span style={{
                            padding: '2px 7px', borderRadius: 6, fontWeight: 700,
                            background: 'rgba(91, 72, 162, 0.12)', color: 'var(--fg-accent, #5b48a2)',
                          }}>
                            Page {fig.page} · Fig {fig.index}
                          </span>
                          <span style={{ color: 'var(--fg-muted, #5a6275)', fontFamily: 'ui-monospace, monospace' }}>
                            {fig.kind} · {fig.width}×{fig.height}
                          </span>
                        </div>
                        {fig.caption && (
                          <div style={{
                            fontSize: 12, color: 'var(--fg-muted, #5a6275)', lineHeight: 1.35,
                            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                          }}>
                            {fig.caption}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
                          <button
                            type="button"
                            disabled={pickingId === fig.id}
                            onClick={() => openFigure(fig)}
                            style={{
                              flex: 1, height: 32, borderRadius: 8, border: 'none', cursor: 'pointer',
                              background: 'var(--fg-accent, #5b48a2)', color: '#ffffff',
                              fontWeight: 600, fontSize: 12.5,
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                            }}
                          >
                            <Sparkles size={13} />
                            {pickingId === fig.id ? 'Opening…' : 'Open in Studio'}
                          </button>
                          <a
                            href={fig.data_url}
                            download={`page${fig.page}_fig${fig.index}.png`}
                            title="Download figure PNG"
                            style={{
                              width: 32, height: 32, borderRadius: 8,
                              border: '1px solid var(--fg-border, #e2e5ed)',
                              background: 'var(--fg-surface, #fff)', color: 'var(--fg-ink, #141824)',
                              display: 'grid', placeItems: 'center', textDecoration: 'none',
                            }}
                          >
                            <Download size={13} />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
