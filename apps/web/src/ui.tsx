import * as Controls from './controls.js'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, Check, X, LoaderCircle, ChevronLeft, Copy } from 'lucide-react'
import { useApp } from './api'

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link className="rt-brand" aria-label="Rentora home" to={to}>
      <img src="/rentora.svg" alt="" height="36" width="36" />
      Rentora
    </Link>
  )
}
export function Initials({ name }: { name: string }) {
  return (
    <span className="rt-initials" aria-hidden="true">
      {name
        ?.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()}
    </span>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId()
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => {
      dialog.close()
      previous?.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={`rt-modal${wide ? ' rt-wide' : ''}`}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === ref.current) close()
      }}
    >
      <Controls.ModalContent>
        <div className="rt-modal-head">
          <h2 id={id}>{title}</h2>
          <button className="icon-btn small" onClick={close} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        {children}
      </Controls.ModalContent>
    </dialog>
  )
}
export function Notice({ error, children }: { error?: boolean; children: ReactNode }) {
  return (
    <div role={error ? 'alert' : 'status'} className={`rt-note${error ? ' rt-error' : ''}`}>
      {error ? <AlertCircle size={18} /> : <Check size={18} />}
      <div>{children}</div>
    </div>
  )
}
export function Empty({
  title,
  body,
  link,
  label,
}: {
  title: string
  body: string
  link?: string
  label?: string
}) {
  return (
    <div className="rt-empty">
      <h3>{title}</h3>
      <p>{body}</p>
      {link && (
        <Link className="btn solid" to={link}>
          {label}
          <ArrowRight size={16} />
        </Link>
      )}
    </div>
  )
}
export function Spinner() {
  return <LoaderCircle className="rt-spin" size={17} aria-label="Loading" />
}
export function CopyButton({ text, label = 'Copy link' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const { toast } = useApp()
  return (
    <button
      type="button"
      className="btn small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setCopied(true)
          setTimeout(() => setCopied(false), 2200)
        } catch {
          toast('Select the text to copy it manually.', true)
        }
      }}
    >
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? 'Copied' : label}
    </button>
  )
}
export function Back({ to, label }: { to: string; label: string }) {
  return (
    <Link className="rt-link" to={to}>
      <ChevronLeft size={16} />
      {label}
    </Link>
  )
}
export function unread(thread: any, id: string) {
  return thread.messages.filter((message: any) => message.userId !== id && !message.read?.includes(id))
    .length as number
}
export function useJob() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const locked = useRef(false)
  async function run(job: () => Promise<void>) {
    if (locked.current) return
    locked.current = true
    setPending(true)
    setError('')
    try {
      await job()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Something went wrong. Please retry.')
    } finally {
      setPending(false)
      locked.current = false
    }
  }
  return { run, pending, error, setError }
}
