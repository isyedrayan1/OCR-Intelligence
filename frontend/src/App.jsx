import { useState, useEffect, useRef } from 'react'
import {
  FileSearch2, RefreshCw, AlertCircle, CheckCircle2,
  Loader2, RotateCcw, FolderOpen, X, FileText,
} from 'lucide-react'
import UploadZone from './components/UploadZone'
import ProgressBar from './components/ProgressBar'
import ResultsDashboard from './components/ResultsDashboard'
import ChatPanel from './components/ChatPanel'
import { uploadDocument } from './services/api'
import './App.css'

const STAGES = [
  { key: 'upload',  label: 'Uploading file…',    pct: 20 },
  { key: 'ocr',     label: 'Running OCR…',        pct: 50 },
  { key: 'polish',  label: 'Polishing with AI…',  pct: 75 },
  { key: 'summary', label: 'Generating summary…', pct: 90 },
  { key: 'done',    label: 'Complete',            pct: 100 },
]

// ── Retry dialog ──────────────────────────────────────────────────────────────
function RetryDialog({ file, onRetry, onNewFile, onClose }) {
  const dialogRef = useRef(null)

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Close on backdrop click
  const handleBackdrop = (e) => {
    if (e.target === dialogRef.current) onClose()
  }

  const sizeKB = file ? (file.size / 1024).toFixed(1) : null

  return (
    <div
      ref={dialogRef}
      onClick={handleBackdrop}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="retry-dialog-title"
    >
      <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl
        p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-500/15 flex items-center justify-center flex-shrink-0">
              <AlertCircle size={18} className="text-red-400" />
            </div>
            <div>
              <h2 id="retry-dialog-title" className="text-sm font-semibold text-slate-100">
                Processing failed
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">How would you like to proceed?</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-300 transition-colors mt-0.5"
            aria-label="Close dialog"
          >
            <X size={16} />
          </button>
        </div>

        {/* Current file chip */}
        {file && (
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-800
            border border-slate-700">
            <FileText size={14} className="text-brand-500 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-200 truncate">{file.name}</p>
              <p className="text-xs text-slate-500">{sizeKB} KB</p>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            onClick={onRetry}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl
              bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium
              transition-colors"
          >
            <RotateCcw size={14} />
            Retry same file
          </button>
          <button
            onClick={onNewFile}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl
              bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-600
              text-slate-300 text-sm font-medium transition-colors"
          >
            <FolderOpen size={14} />
            Choose a different file
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Status badge (nav) ────────────────────────────────────────────────────────
function StatusBadge({ stage, error }) {
  if (error) return (
    <span className="flex items-center gap-1.5 text-xs text-red-400 font-medium">
      <AlertCircle size={13} /> Error
    </span>
  )
  if (stage === 'done') return (
    <span className="flex items-center gap-1.5 text-xs text-green-400 font-medium">
      <CheckCircle2 size={13} /> Ready
    </span>
  )
  if (stage) {
    const info = STAGES.find((s) => s.key === stage)
    return (
      <span className="flex items-center gap-1.5 text-xs text-brand-500 font-medium">
        <Loader2 size={13} className="animate-spin" /> {info?.label ?? 'Processing…'}
      </span>
    )
  }
  return null
}

// ── Main app ──────────────────────────────────────────────────────────────────
export default function App() {
  const [stage, setStage] = useState(null)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [lastFile, setLastFile] = useState(null)       // persists last selected file
  const [showRetryDialog, setShowRetryDialog] = useState(false)

  const isProcessing = stage && stage !== 'done'

  const processFile = async (file) => {
    setError(null)
    setResult(null)
    setStage('upload')
    setProgress(5)
    setShowRetryDialog(false)

    try {
      const stageTimer = (key, pct, delay) =>
        setTimeout(() => { setStage(key); setProgress(pct) }, delay)

      const t1 = stageTimer('ocr',     40, 800)
      const t2 = stageTimer('polish',  65, 2400)
      const t3 = stageTimer('summary', 85, 4000)

      const data = await uploadDocument(file, (p) => {
        setProgress((prev) => Math.max(prev, Math.round(p * 0.2)))
      })

      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3)
      setStage('done')
      setProgress(100)
      setResult(data)
    } catch (err) {
      setStage(null)
      setProgress(0)
      const detail = err?.response?.data?.detail
      setError(
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
          ? detail.map((d) => d.msg).join(', ')
          : 'Something went wrong. Please try again.'
      )
    }
  }

  // Called by UploadZone — store file then process
  const handleFile = (file) => {
    setLastFile(file)
    processFile(file)
  }

  // "Try again" button in error banner — open dialog if we have a last file
  const handleTryAgainClick = () => {
    if (lastFile) {
      setShowRetryDialog(true)
    } else {
      // No previous file — just clear error so user can upload fresh
      setError(null)
    }
  }

  // Dialog: retry same file
  const handleRetryCurrentFile = () => {
    processFile(lastFile)
  }

  // Dialog: choose new file — clear everything and close dialog
  const handleChooseNewFile = () => {
    setShowRetryDialog(false)
    setError(null)
    setLastFile(null)
  }

  const handleReset = () => {
    setStage(null)
    setProgress(0)
    setResult(null)
    setError(null)
    setLastFile(null)
  }

  const currentStageInfo = STAGES.find((s) => s.key === stage)

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">

      {/* Retry dialog */}
      {showRetryDialog && (
        <RetryDialog
          file={lastFile}
          onRetry={handleRetryCurrentFile}
          onNewFile={handleChooseNewFile}
          onClose={() => setShowRetryDialog(false)}
        />
      )}

      {/* ── Nav ── */}
      <header className="border-b border-slate-800/60 backdrop-blur-sm sticky top-0 z-10 bg-slate-950/80">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-brand-500 flex items-center justify-center">
              <FileSearch2 size={15} className="text-white" />
            </div>
            <span className="text-sm font-bold text-slate-100 tracking-tight">DocuSense</span>
          </div>
          <StatusBadge stage={stage} error={error} />
        </div>
      </header>

      {/* ── Main ── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">

        {/* UPLOAD / IDLE STATE */}
        {!result && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center space-y-2 pb-2">
              <h1 className="text-3xl font-bold text-slate-100 tracking-tight">
                Extract, polish & understand
                <span className="text-brand-500"> any document</span>
              </h1>
              <p className="text-slate-400 text-sm">
                Upload a PDF, image, or Word file — we OCR it, clean it with AI, and let you chat with the content.
              </p>
            </div>

            <UploadZone onFile={handleFile} disabled={isProcessing} />

            {isProcessing && (
              <ProgressBar progress={progress} label={currentStageInfo?.label ?? 'Processing…'} />
            )}

            {stage === 'done' && !result && (
              <ProgressBar progress={100} label="Complete" />
            )}

            {/* Error banner */}
            {error && (
              <div className="flex items-start gap-3 rounded-xl border border-red-500/30
                bg-red-950/30 px-4 py-3">
                <AlertCircle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-red-300 font-medium">Processing failed</p>
                  <p className="text-xs text-red-400 mt-0.5 break-words">{error}</p>
                </div>
                <button
                  onClick={handleTryAgainClick}
                  className="text-xs text-red-400 hover:text-red-200 transition-colors
                    flex-shrink-0 underline underline-offset-2"
                >
                  Try again
                </button>
              </div>
            )}
          </div>
        )}

        {/* RESULTS STATE */}
        {result && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-100">Results</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {result.filename} — processed successfully
                </p>
              </div>
              <button
                onClick={handleReset}
                className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-200
                  px-3 py-1.5 rounded-lg hover:bg-slate-800 border border-slate-700
                  hover:border-slate-600 transition-all"
              >
                <RefreshCw size={14} />
                New document
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:h-[calc(100vh-220px)] h-auto">
              <ResultsDashboard result={result} />
              <ChatPanel documentText={result.polished_text || result.raw_text} />
            </div>
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-800/60 py-4">
        <p className="text-center text-xs text-slate-600">
          DocuSense · OCR powered by Tesseract · LLM by Groq
        </p>
      </footer>
    </div>
  )
}
