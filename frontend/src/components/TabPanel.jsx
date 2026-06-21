import React, { useState } from 'react'

export default function TabPanel({ tabs }) {
  const [active, setActive] = useState(0)

  return (
    <div className="flex flex-col h-full">
      {/* Tab headers */}
      <div className="flex gap-1 border-b border-slate-800 mb-4">
        {tabs.map((tab, i) => (
          <button
            key={tab.label}
            onClick={() => setActive(i)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors
              ${active === i
                ? 'text-brand-500 border-b-2 border-brand-500 -mb-px bg-slate-900'
                : 'text-slate-400 hover:text-slate-200'
              }`}
          >
            {tab.icon && <tab.icon size={15} />}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active content */}
      <div className="flex-1 overflow-auto">
        {tabs[active].content}
      </div>
    </div>
  )
}
