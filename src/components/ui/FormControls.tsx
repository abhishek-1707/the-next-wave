import { useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

type FieldShellProps = {
  label: string
  hint?: string
  error?: string
  children: ReactNode
}

export function FieldShell({ label, hint, error, children }: FieldShellProps) {
  return (
    <label className="field-label">
      <span className="field-label-row">
        <span>{label}</span>
        {hint && <span className="field-hint">{hint}</span>}
      </span>
      {children}
      {error && <span role="alert" style={{ color: 'var(--status-danger)', fontSize: 12 }}>{error}</span>}
    </label>
  )
}

export function TextInput({
  label,
  hint,
  error,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string }) {
  const input = <input className={`field-input ${className}`.trim()} {...props} />
  if (!label) return input
  return <FieldShell label={label} hint={hint} error={error}>{input}</FieldShell>
}

export function TextArea({
  label,
  hint,
  error,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string; error?: string }) {
  const el = <textarea className={`field-textarea ${className}`.trim()} {...props} />
  if (!label) return el
  return <FieldShell label={label} hint={hint} error={error}>{el}</FieldShell>
}

export function SelectInput({
  label,
  hint,
  error,
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; hint?: string; error?: string; children: ReactNode }) {
  const el = <select className={`field-select ${className}`.trim()} {...props}>{children}</select>
  if (!label) return el
  return <FieldShell label={label} hint={hint} error={error}>{el}</FieldShell>
}

type FileDropzoneProps = {
  accept: string
  file: File | null
  onSelect: (file: File | null) => void
  title?: string
  hint?: string
}

export function FileDropzone({
  accept,
  file,
  onSelect,
  title = 'Drop a file here or click to browse',
  hint = 'JPEG, PNG, or PDF · max 5 MB',
}: FileDropzoneProps) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div
      className={`nw-dropzone ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const dropped = e.dataTransfer.files?.[0] ?? null
        if (dropped) onSelect(dropped)
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={title}
        onChange={(e) => onSelect(e.target.files?.[0] ?? null)}
      />
      <strong>{file ? file.name : title}</strong>
      <span>
        {file
          ? `${(file.size / 1024).toFixed(0)} KB selected — click or drop to replace`
          : hint}
      </span>
    </div>
  )
}
