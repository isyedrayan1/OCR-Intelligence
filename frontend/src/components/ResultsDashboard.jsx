import React, { useState } from 'react'
import { FileSearch, Sparkles, AlignLeft, Copy, Check } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import TabPanel from './TabPanel'

// ── Copy button ───────────────────────────────────────────────────────────────
function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      onClick={copy}
      className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200
        transition-colors px-2 py-1 rounded-lg hover:bg-slate-800"
    >
      {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

// ── Shared markdown component map ─────────────────────────────────────────────
function markdownComponents(codeBackground = 'bg-slate-950') {
  return {
    h1: ({ children }) => (
      <h1 className="text-lg font-bold text-slate-100 mt-4 mb-2 first:mt-0">{children}</h1>
    ),
    h2: ({ children }) => (
      <h2 className="text-base font-semibold text-slate-100 mt-4 mb-1.5 first:mt-0 border-b border-slate-700/60 pb-1">
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="text-sm font-semibold text-slate-200 mt-3 mb-1 first:mt-0">{children}</h3>
    ),
    p: ({ children }) => (
      <p className="text-sm text-slate-300 leading-relaxed mb-2 last:mb-0">{children}</p>
    ),
    ul: ({ children }) => (
      <ul className="list-disc pl-5 mb-2 space-y-0.5 text-sm text-slate-300">{children}</ul>
    ),
    ol: ({ children }) => (
      <ol className="list-decimal pl-5 mb-2 space-y-0.5 text-sm text-slate-300">{children}</ol>
    ),
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    strong: ({ children }) => (
      <strong className="font-semibold text-slate-100">{children}</strong>
    ),
    em: ({ children }) => <em className="italic text-slate-300">{children}</em>,
    blockquote: ({ children }) => (
      <blockquote className="border-l-2 border-brand-500 pl-3 my-2 text-slate-400 italic text-sm">
        {children}
      </blockquote>
    ),
    hr: () => <hr className="border-slate-700 my-3" />,
    code: ({ inline, children }) =>
      inline ? (
        <code className={`${codeBackground} px-1.5 py-0.5 rounded text-xs font-mono text-brand-500 border border-slate-700`}>
          {children}
        </code>
      ) : (
        <pre className={`${codeBackground} rounded-lg p-3 my-2 overflow-x-auto border border-slate-700`}>
          <code className="text-xs font-mono text-slate-300">{children}</code>
        </pre>
      ),
    table: ({ children }) => (
      <div className="overflow-x-auto my-2">
        <table className="text-xs text-slate-300 border-collapse w-full">{children}</table>
      </div>
    ),
    th: ({ children }) => (
      <th className="border border-slate-700 px-3 py-1.5 bg-slate-800 text-slate-100 font-semibold text-left">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="border border-slate-700 px-3 py-1.5">{children}</td>
    ),
  }
}

// ── Summary block — gradient card with markdown ───────────────────────────────
function SummaryBlock({ text }) {
  return (
    <div className="relative group rounded-xl bg-gradient-to-br from-brand-500/10 to-indigo-500/10
      border border-brand-500/20 p-5">
      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <CopyButton text={text} />
      </div>
      {text ? (
        <ReactMarkdown components={markdownComponents('bg-slate-900')}>
          {text}
        </ReactMarkdown>
      ) : (
        <p className="text-sm text-slate-500 italic">No summary available.</p>
      )}
    </div>
  )
}

// ── Polished / Raw text block — scrollable markdown ───────────────────────────
function MarkdownBlock({ text }) {
  return (
    <div className="relative group">
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
        <CopyButton text={text} />
      </div>
      <div className="bg-slate-950 rounded-xl p-4 border border-slate-800 max-h-96 overflow-y-auto">
        {text ? (
          <ReactMarkdown components={markdownComponents('bg-slate-900')}>
            {text}
          </ReactMarkdown>
        ) : (
          <p className="text-sm text-slate-500 italic">No content.</p>
        )}
      </div>
    </div>
  )
}

// ── Raw OCR — keep as monospace pre (it's raw, not markdown) ─────────────────
function RawBlock({ text }) {
  return (
    <div className="relative group">
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
        <CopyButton text={text} />
      </div>
      <pre className="whitespace-pre-wrap text-xs text-slate-400 leading-relaxed font-mono
        bg-slate-950 rounded-xl p-4 border border-slate-800 max-h-96 overflow-y-auto">
        {text || <span className="text-slate-500 italic">No content.</span>}
      </pre>
    </div>
  )
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export default function ResultsDashboard({ result }) {
  const tabs = [
    {
      label: 'Summary',
      icon: AlignLeft,
      content: <SummaryBlock text={result.summary} />,
    },
    {
      label: 'Polished Text',
      icon: Sparkles,
      content: <MarkdownBlock text={result.polished_text} />,
    },
    {
      label: 'Raw OCR',
      icon: FileSearch,
      content: <RawBlock text={result.raw_text} />,
    },
  ]

  return (
    <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 h-full overflow-auto">
      <div className="flex items-center gap-2 mb-4">
        <span className="px-2.5 py-1 rounded-full bg-brand-500/15 text-brand-500 text-xs font-medium">
          {result.filename}
        </span>
      </div>
      <TabPanel tabs={tabs} />
    </div>
  )
}
