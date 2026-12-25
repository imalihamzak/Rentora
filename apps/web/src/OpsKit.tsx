import * as Controls from './controls.js'
import { useEffect, useRef, type ReactNode, type HTMLProps } from 'react'
import { ChevronLeft, ChevronRight, ClipboardList, Search as SearchIcon, X } from 'lucide-react'

export const money = (cents = 0) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100)
export const words = (key = '') =>
  String(key)
    .replace(/[-_]/g, ' ')
    .replace(/^\w/, (s) => s.toUpperCase())
export const ms = (dt: any) => +new Date(dt)
export const hour = 3600000
export const day = 24 * hour
export function when(dt: any, detail: 'day' | 'time' | 'long' | 'date' = 'date') {
  if (dt == null || isNaN(ms(dt))) return '—'
  const opts: Intl.DateTimeFormatOptions = { timeZone: 'America/Chicago' }
  if (detail !== 'time') Object.assign(opts, { month: 'short', day: 'numeric' })
  if (detail === 'long') Object.assign(opts, { weekday: 'short', year: 'numeric' })
  if (detail !== 'day') Object.assign(opts, { hour: 'numeric', minute: '2-digit' })
  return new Date(dt).toLocaleString('en-US', opts)
}
export const searchMatches = (q: string, ...fields: any[]) =>
  !q.trim() || fields.join(' ').toLowerCase().includes(q.trim().toLowerCase())

export function Drawer({
  title,
  eyebrow,
  onClose,
  children,
  small = false,
}: {
  title: string
  eyebrow?: string
  onClose: () => void
  children: ReactNode
  small?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    const last = document.activeElement as HTMLElement
    el.showModal()
    const existing = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = existing
      last?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={'op-dialog' + (small ? ' op-small' : '')}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section className="op-dialog-inner">
        <header>
          <div>
            {eyebrow && <span className="op-eyebrow">{eyebrow}</span>}
            <h2>{title}</h2>
          </div>
          <button type="button" className="op-icon" onClick={onClose} aria-label="Close panel">
            <X size={20} />
          </button>
        </header>
        <div className="op-dialog-body">{children}</div>
      </section>
    </dialog>
  )
}

export function Status({ value }: { value: string }) {
  const tone =
    value === 'inactive'
      ? ''
      : /reject|overdue|fail|cancel|closed|suspend|disput|damage|blocked|declin/.test(value)
        ? 'red'
        : /approve|active|complete|available|paid|clear|ready|resolv|deliver|confirm|publish|accept/.test(
              value,
            )
          ? 'green'
          : /progress|transit|route|assigned|processing/.test(value)
            ? 'blue'
            : /hold|pending|request|inspection|review|await|maintenance|open|due|collect|unassigned/.test(
                  value,
                )
              ? 'amber'
              : ''
  return (
    <span className={'op-status ' + tone}>
      <i />
      {words(value)}
    </span>
  )
}
export function Empty({
  title = 'No records found',
  hint,
  children,
}: {
  title?: string
  hint?: string
  children?: ReactNode
}) {
  return (
    <div className="op-empty">
      <ClipboardList />
      <strong>{title}</strong>
      {hint && <span>{hint}</span>}
      {children}
    </div>
  )
}
export function Search({
  value,
  onChange,
  placeholder = 'Search',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <label className="op-search">
      <SearchIcon size={16} />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}
export function Field({
  label,
  hint,
  ...props
}: HTMLProps<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="op-field">
      <span>{label}</span>
      <Controls.Input {...props} label={label} />
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function Select({ label, children, ...props }: HTMLProps<HTMLSelectElement> & { label: string }) {
  return (
    <label className="op-field">
      <span>{label}</span>
      <Controls.Select aria-label={label} {...props}>
        {children}
      </Controls.Select>
    </label>
  )
}
export function Note({ children, tone = '' }: { children: ReactNode; tone?: string }) {
  return (
    <div className={'op-note ' + tone} role={tone === 'error' ? 'alert' : undefined}>
      {children}
    </div>
  )
}
export function KV({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="op-kv">
      <span>{k}</span>
      <strong>{children}</strong>
    </div>
  )
}
export function Sheet({
  title,
  actions,
  children,
  className = '',
}: {
  title?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={'op-sheet ' + className}>
      {(title || actions) && (
        <div className="op-sheet-h">
          <h3>{title}</h3>
          {actions}
        </div>
      )}
      {children}
    </section>
  )
}
export function Table({
  labels,
  children,
  empty,
}: {
  labels: string[]
  children: ReactNode
  empty?: boolean
}) {
  const rowsRef = useRef<HTMLTableSectionElement>(null)
  useEffect(() => {
    for (const tr of Array.from(rowsRef.current?.rows || []))
      Array.from(tr.cells).forEach((td, i) => {
        td.dataset.label = labels[i] || ''
      })
  })
  if (empty) return <Empty />
  return (
    <div className="op-table">
      <table>
        <thead>
          <tr>
            {labels.map((item, i) => (
              <th key={i}>{item}</th>
            ))}
          </tr>
        </thead>
        <tbody ref={rowsRef}>{children}</tbody>
      </table>
    </div>
  )
}
export function Pager({
  page,
  total,
  onChange,
  size = 12,
}: {
  page: number
  total: number
  onChange: (v: number) => void
  size?: number
}) {
  const max = Math.ceil(total / size)
  if (max <= 1) return null
  return (
    <nav className="op-pager">
      <span>
        {(page - 1) * size + 1}–{Math.min(page * size, total)} of {total}
      </span>
      <button
        className="op-icon"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={17} />
      </button>
      <button
        className="op-icon"
        disabled={page >= max}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight size={17} />
      </button>
    </nav>
  )
}

import { useState } from 'react'
import { Camera, Plus, LoaderCircle } from 'lucide-react'
import { useApp } from './api'
import { DateTime } from 'luxon'
export const local = (time: string) => DateTime.fromISO(time, { zone: 'America/Chicago' })
export const fromLocal = (value: string) => local(value).toUTC().toISO()
export function useOps() {
  const ctx = useApp()
  const { s } = ctx
  const me = s.me
  const own = (x: any) =>
    ['admin', 'support'].includes(me.role) ||
    (x.vendorId === me.vendorId && (!me.branchIds?.length || me.branchIds.includes(x.branchId || x.id)))
  const lookup = (field: string) => (id: string) => s[field]?.find((a: any) => a.id === id)
  return {
    ...ctx,
    me,
    own,
    listing: lookup('listings'),
    unit: lookup('units'),
    vendor: lookup('vendors'),
    user: lookup('users'),
    branch: lookup('branches'),
    booking: lookup('bookings'),
  }
}
export function useSubmit() {
  const { act } = useApp()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [success, setSuccess] = useState('')
  async function run(action: string, payload: any, next?: (result: any) => void, message = '') {
    if (busy) return
    setErr('')
    setSuccess('')
    setBusy(true)
    try {
      const result = await act(action, payload)
      if (result?.error) throw new Error(result.error)
      next?.(result)
      if (message) setSuccess(message)
    } catch (e: any) {
      setErr(e.message || 'Unable to save. Check your connection and retry.')
    } finally {
      setBusy(false)
    }
  }
  return {
    busy,
    run,
    error: err ? <Note tone="error">{err}</Note> : success ? <Note>{success}</Note> : null,
    clear: () => {
      setErr('')
      setSuccess('')
    },
  }
}
export function Confirm({
  label,
  action,
  payload,
  message,
  children,
  done,
  buttonClass = 'op-btn',
  tone = '',
  defaultReason = '',
  requireReason = true,
}: {
  label: string
  action: string
  payload: any
  message: ReactNode
  children?: ReactNode
  done?: (result: any) => void
  buttonClass?: string
  tone?: string
  defaultReason?: string
  requireReason?: boolean
}) {
  const [visible, setVisible] = useState(false)
  const { busy, run, error, clear } = useSubmit()
  return (
    <>
      <button
        type="button"
        className={buttonClass}
        onClick={() => {
          clear()
          setVisible(true)
        }}
      >
        {label}
      </button>
      {visible && (
        <Drawer title={label} eyebrow="Confirm change" onClose={() => setVisible(false)} small>
          <Controls.Form
            className="op-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              run(
                action,
                {
                  ...payload,
                  ...Object.fromEntries(form),
                  ...(form.has('amount') ? { amount: Math.round(Number(form.get('amount')) * 100) } : {}),
                },
                (res) => {
                  setVisible(false)
                  done?.(res)
                },
              )
            }}
          >
            <div>{message}</div>
            {children}
            {requireReason && (
              <Field
                label="Reason"
                required
                minLength={2}
                name="reason"
                defaultValue={defaultReason}
                maxLength={500}
                placeholder="Explain this decision"
              />
            )}
            {error}
            <div className="op-row end">
              <button type="button" className="op-btn" onClick={() => setVisible(false)}>
                Back
              </button>
              <button className={'op-btn ' + (tone || 'green')} disabled={busy}>
                {busy ? 'Saving…' : label}
              </button>
            </div>
          </Controls.Form>
        </Drawer>
      )}
    </>
  )
}
export function Photos({
  photos,
  setPhotos,
  label = 'Evidence',
  limit = 6,
  sample = 0,
}: {
  photos: string[]
  setPhotos: (images: string[]) => void
  label?: string
  limit?: number
  sample?: number
}) {
  const { upload, s } = useApp()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState<File | null>(null)
  const [err, setErr] = useState('')
  async function add(file: File) {
    setBusy(true)
    setErr('')
    setFailed(null)
    try {
      setProgress(0)
      const url = await upload(file, setProgress)
      setPhotos([...photos, url])
    } catch (e: any) {
      setErr(e.message)
      setFailed(file)
    } finally {
      setBusy(false)
    }
  }
  const next = Array.from(
    { length: 6 },
    (_, i) => '/api/v1/sample/' + (((i + sample) % 6) + 1) + '.svg',
  ).find((v) => !photos.includes(v))
  return (
    <div className="op-stack tight">
      <div className="op-row between">
        <b>{label}</b>
        <small>
          {photos.length} / {limit}
        </small>
      </div>
      {photos.length > 0 && (
        <div className="op-photos">
          {photos.map((url, i) => (
            <figure key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                <img alt={label + ' ' + (i + 1)} src={url} />
              </a>
              <button
                type="button"
                aria-label={'Remove ' + label + ' ' + (i + 1)}
                onClick={() => setPhotos(photos.filter((p) => p !== url))}
              >
                <X size={15} />
              </button>
            </figure>
          ))}
        </div>
      )}
      {photos.length < limit && (
        <div className="op-row">
          <label className="op-btn file">
            <Camera size={16} />
            Add photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              aria-label={'Upload ' + label}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void add(f)
                e.target.value = ''
              }}
            />
          </label>
          {s.sampleMode && next && (
            <button
              type="button"
              className="op-btn"
              disabled={busy}
              onClick={() => setPhotos([...photos, next])}
            >
              <Plus size={16} />
              Sample photo
            </button>
          )}
        </div>
      )}
      {busy && (
        <div role="status" className="op-row">
          <LoaderCircle size={16} /> Uploading…{' '}
          <progress aria-label="Uploading image" value={progress} max={100} />
          {progress}%
        </div>
      )}
      {failed && (
        <Note tone="error">
          {err}{' '}
          <button type="button" className="op-link" onClick={() => add(failed)}>
            Retry upload
          </button>
        </Note>
      )}
    </div>
  )
}
export const amount = (value: string | number | FormDataEntryValue | null) => Math.round(Number(value) * 100)
export const userRole = (r: string) =>
  ({
    owner: 'Owner',
    fleet: 'Fleet manager',
    driver: 'Driver',
    admin: 'Platform admin',
    support: 'Support agent',
    renter: 'Renter',
  })[r] || words(r)
export const unitIds = (b: any): string[] => b.items.flatMap((it: any) => it.unitIds || [])
export const titleOf = (b: any) =>
  b.items.map((it: any) => (it.qty > 1 ? it.qty + ' × ' : '') + it.title).join(', ')
export const directions = (b: any) => (b.mode === 'delivery' ? b.address : 'Branch pickup')
export const cardDate = (b: any) => when(b.start) + ' – ' + when(b.end)
export const orderFor = (s: any, b: any) => {
  if (b.id === s.tourBookingId) return -1
  if (b.exception || b.overdue) return 0
  const rank = [
    'pending',
    'confirmed',
    'ready',
    'en_route',
    'arrived',
    'collected',
    'collecting',
    'active',
    'disputed',
    'completed',
  ].indexOf(b.status)
  return rank < 0 ? 20 : rank + 2
}
