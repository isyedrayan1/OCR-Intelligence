import React, { useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { UploadCloud, FileText } from 'lucide-react'

const ACCEPTED = {
  'image/*': ['.png', '.jpg', '.jpeg', '.bmp', '.tiff', '.webp'],
  'application/pdf': ['.pdf'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
}

export default function UploadZone({ onFile, disabled }) {
  const onDrop = useCallback(
    (accepted) => {
      if (accepted.length > 0) onFile(accepted[0])
    },
    [onFile]
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    disabled,
  })

  const borderColor = isDragReject
    ? 'border-red-500 bg-red-950/30'
    : isDragActive
    ? 'border-brand-500 bg-brand-500/10'
    : 'border-slate-700 hover:border-brand-500 bg-slate-900/60 hover:bg-slate-900'

  return (
    <div
      {...getRootProps()}
      className={`relative flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed
        px-8 py-16 cursor-pointer transition-all duration-200 ${borderColor}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <input {...getInputProps()} />

      <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-500/10 text-brand-500">
        {isDragActive ? (
          <UploadCloud size={32} className="animate-bounce" />
        ) : (
          <FileText size={32} />
        )}
      </div>

      <div className="text-center">
        <p className="text-lg font-semibold text-slate-200">
          {isDragActive ? 'Drop it here…' : 'Drag & drop your document'}
        </p>
        <p className="mt-1 text-sm text-slate-400">
          or <span className="text-brand-500 underline underline-offset-2">browse</span> to choose a file
        </p>
        <p className="mt-3 text-xs text-slate-500">
          PNG · JPG · PDF · DOC · DOCX · TIFF · BMP — max 10 MB
        </p>
      </div>

      {isDragReject && (
        <p className="text-sm text-red-400 font-medium">File type not supported or too large.</p>
      )}
    </div>
  )
}
