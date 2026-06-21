import React, { useState, useRef, useEffect } from 'react'
import { SendHorizonal, Bot, User, Loader2 } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { sendChatMessage } from '../services/api'

// ── Markdown components for assistant bubbles ────────────────────────────────
const assistantMarkdown = {
  h1: ({ children }) => (
    <h1 className="text-base font-bold text-slate-100 mt-3 mb-1.5 first:mt-0">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-sm font-semibold text-slate-100 mt-3 mb-1 first:mt-0 border-b border-slate-700/50 pb-0.5">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-sm font-semibold text-slate-200 mt-2 mb-0.5 first:mt-0">{children}</h3>
  ),
  p: ({ children }) => (
    <p className="mb-1.5 last:mb-0 leading-relaxed">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-4 mb-1.5 space-y-0.5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-4 mb-1.5 space-y-0.5">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-white">{children}</strong>
  ),
  em: ({ children }) => <em className="italic opacity-90">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-2 border-slate-500 pl-2.5 my-1.5 opacity-75 italic text-xs">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-slate-600 my-2" />,
  code: ({ inline, children }) =>
    inline ? (
      <code className="bg-slate-900 px-1 py-0.5 rounded text-xs font-mono text-brand-500 border border-slate-700">
        {children}
      </code>
    ) : (
      <pre className="bg-slate-900 rounded-lg p-2.5 my-1.5 overflow-x-auto border border-slate-700 text-left">
        <code className="text-xs font-mono text-slate-300">{children}</code>
      </pre>
    ),
  table: ({ children }) => (
    <div className="overflow-x-auto my-1.5">
      <table className="text-xs border-collapse w-full">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-slate-600 px-2 py-1 bg-slate-800 font-semibold text-left">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-slate-600 px-2 py-1">{children}</td>
  ),
}

// ── Chat panel ────────────────────────────────────────────────────────────────
export default function ChatPanel({ documentText }) {
  const [history, setHistory] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, loading])

  const handleSend = async (e) => {
    e.preventDefault()
    const msg = input.trim()
    if (!msg || loading) return

    setInput('')
    setError(null)

    const optimisticHistory = [...history, { role: 'user', content: msg }]
    setHistory(optimisticHistory)
    setLoading(true)

    try {
      const { reply, conversation_history } = await sendChatMessage(
        documentText,
        history,
        msg
      )
      setHistory(conversation_history)
    } catch (err) {
      setError(err?.response?.data?.detail || 'Failed to get a response. Try again.')
      setHistory(history)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">

      {/* Header */}
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-800">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-500/15 text-brand-500">
          <Bot size={17} />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-200">Document Chat</p>
          <p className="text-xs text-slate-500">Ask anything about your document</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 min-h-0">

        {/* Empty state */}
        {history.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-10">
            <div className="w-12 h-12 rounded-2xl bg-brand-500/10 flex items-center justify-center text-brand-500">
              <Bot size={24} />
            </div>
            <p className="text-sm text-slate-400 max-w-xs">
              Your document is ready. Ask me anything about its contents.
            </p>
            <div className="flex flex-wrap gap-2 justify-center mt-1">
              {[
                'Summarise the key points',
                'What are the main topics?',
                'List any dates mentioned',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setInput(suggestion)}
                  className="text-xs px-3 py-1.5 rounded-full border border-slate-700 text-slate-400
                    hover:border-brand-500 hover:text-brand-500 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Message bubbles */}
        {history.map((msg, i) => (
          <div
            key={i}
            className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            {/* Avatar */}
            <div
              className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center
                ${msg.role === 'user'
                  ? 'bg-brand-500 text-white'
                  : 'bg-slate-700 text-slate-300'}`}
            >
              {msg.role === 'user' ? <User size={13} /> : <Bot size={13} />}
            </div>

            {/* Bubble */}
            <div
              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm
                ${msg.role === 'user'
                  ? 'bg-brand-500 text-white rounded-tr-sm'
                  : 'bg-slate-800 text-slate-200 rounded-tl-sm'}`}
            >
              {msg.role === 'assistant' ? (
                <ReactMarkdown components={assistantMarkdown}>
                  {msg.content}
                </ReactMarkdown>
              ) : (
                <p className="leading-relaxed">{msg.content}</p>
              )}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 w-7 h-7 rounded-full bg-slate-700 text-slate-300
              flex items-center justify-center">
              <Bot size={13} />
            </div>
            <div className="bg-slate-800 rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <p className="text-xs text-red-400 text-center px-4 py-2 bg-red-950/30 rounded-xl border border-red-500/20">
            {error}
          </p>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-3 px-4 py-3 border-t border-slate-800"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your document…"
          disabled={loading}
          className="flex-1 bg-slate-800 text-slate-200 placeholder-slate-500 text-sm
            rounded-xl px-4 py-2.5 border border-slate-700 focus:outline-none
            focus:border-brand-500 transition-colors disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="flex items-center justify-center w-10 h-10 rounded-xl bg-brand-500
            text-white hover:bg-brand-600 transition-colors disabled:opacity-40
            disabled:cursor-not-allowed flex-shrink-0"
          aria-label="Send message"
        >
          <SendHorizonal size={16} />
        </button>
      </form>
    </div>
  )
}
