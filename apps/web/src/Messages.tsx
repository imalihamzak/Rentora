import * as Controls from './controls.js'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Headphones,
  ImagePlus,
  Mail,
  MessageCircle,
  MessageSquareText,
  Paperclip,
  Send,
  X,
} from 'lucide-react'
import { bookingPath, localDate, safeLocalPath, useApp } from './api'
import { Empty, Notice, Spinner, unread, useJob } from './ui'

const last = (thread: any) => thread?.messages.at(-1)
function Composer({
  thread,
  booking,
  listing,
  support,
  afterSend,
}: {
  thread: any
  booking: any
  listing: any
  support: boolean
  afterSend: (id: string) => void
}) {
  const { s, act, upload } = useApp()
  const [text, setText] = useState('')
  const [files, setFiles] = useState<string[]>([])
  const [progress, setProgress] = useState(0)
  const { run, pending, error } = useJob()
  const input = useRef<HTMLInputElement>(null)
  const send = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const { id } = await act('message', {
        threadId: thread?.id,
        bookingId: booking?.id,
        listingId: listing?.id,
        text,
        files,
        support,
      })
      setText('')
      setFiles([])
      afterSend(id)
    })
  }
  return (
    <Controls.Form className="rt-compose" onSubmit={send}>
      {error && <Notice error>{error}</Notice>}
      {files.length > 0 && (
        <div className="rt-row">
          {files.map((file, i) => (
            <button
              type="button"
              data-rc-tip="Remove attachment"
              aria-label={`Remove attachment ${i + 1}`}
              className="rt-file"
              key={file + i}
              onClick={() => setFiles(files.filter((_, n) => i !== n))}
            >
              <img src={file} alt="" />
              <X size={15} />
            </button>
          ))}
        </div>
      )}
      {progress > 0 && <progress max={100} value={progress} />}
      <textarea
        aria-label="Message"
        rows={2}
        placeholder={support ? 'Describe the issue for support…' : 'Write a message…'}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="rt-row">
        <input
          type="file"
          hidden
          ref={input}
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file)
              void run(async () => {
                try {
                  const url = await upload(file, setProgress)
                  setFiles((items) => [...items, url])
                } finally {
                  setProgress(0)
                }
              })
          }}
        />
        <button
          type="button"
          className="icon-btn small"
          data-rc-tip="Attach a photo"
          aria-label="Attach a photo"
          disabled={pending || files.length >= 4}
          onClick={() => input.current?.click()}
        >
          <Paperclip size={17} />
        </button>
        {s.sampleMode && (
          <button
            type="button"
            className="btn small"
            disabled={pending || files.length >= 4}
            onClick={() => setFiles([...files, `/api/v1/sample/${files.length + 1}.svg`])}
          >
            <ImagePlus size={17} />
            Sample
          </button>
        )}
        <button className="btn small solid" disabled={pending || (!text.trim() && !files.length)}>
          {pending ? <Spinner /> : <Send size={16} />}Send
        </button>
      </div>
    </Controls.Form>
  )
}

export function Messages() {
  const { s, act } = useApp()
  const [params, set] = useSearchParams()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const [compact, setCompact] = useState(() => matchMedia('(max-width:760px)').matches)
  useEffect(() => {
    const mq = matchMedia('(max-width:760px)')
    const update = () => setCompact(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  const id = params.get('threadId'),
    bookingId = params.get('bookingId'),
    listingId = params.get('listingId')
  const support = s.me.role === 'support' || ['1', 'true'].includes(params.get('support') || '')
  const threads = s.threads
    .slice()
    .sort((a: any, b: any) => String(last(b)?.at).localeCompare(String(last(a)?.at)))
  const vendor = (t: any) => s.vendors.find((v: any) => v.id === t.vendorId)?.name
  const name = (t: any) =>
    t.support && s.me.role !== 'support'
      ? 'Marketplace support'
      : s.me.role === 'renter'
        ? vendor(t)
        : t.messages.find((m: any) => m.userId === t.renterId)?.name || t.messages[0]?.name || 'Rental'
  const filtered = threads.filter(
    (t: any) =>
      (filter === 'unread' ? unread(t, s.me.id) > 0 : filter === 'support' ? t.support : true) &&
      [t.subject, name(t), t.bookingId, ...t.messages.map((m: any) => m.text)]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  )
  const thread = id
    ? threads.find((t: any) => t.id === id)
    : bookingId
      ? threads.find((t: any) => t.bookingId === bookingId && t.support === support)
      : listingId
        ? threads.find((t: any) => t.listingId === listingId)
        : undefined
  const selected = !!(id || bookingId || listingId)
  const booking = s.bookings.find((b: any) => b.id === (thread?.bookingId || bookingId))
  const listing = s.listings.find((l: any) => l.id === (thread?.listingId || listingId))
  const waiting = thread && unread(thread, s.me.id) > 0
  const canStart = !!(
    (booking && ['owner', 'fleet', 'renter'].includes(s.me.role)) ||
    (listing && !support && s.me.role === 'renter')
  )
  const subject = thread?.subject || listing?.title || booking?.items?.[0]?.title
  const title = thread
    ? name(thread)
    : support
      ? 'Marketplace support'
      : s.me.role === 'renter'
        ? vendor(booking || listing || {})
        : booking?.renterName
  useEffect(() => {
    if (waiting && thread?.id) void act('read', { threadId: thread.id }).catch(() => {})
  }, [waiting, thread?.id, act])
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [thread?.id, thread?.messages.length])
  return (
    <main className="rt-wrap rt-chat-page">
      <div className="rt-section-head">
        <h1>Messages</h1>
        <div className="rt-row">
          <Link className="rt-link" to="/notifications">
            <Bell size={17} />
            Alerts
          </Link>
          {s.demo && (
            <Link className="rt-link" to="/inbox">
              <Mail size={17} />
              Local inbox
            </Link>
          )}
        </div>
      </div>
      <div className="rt-chat">
        {(!compact || !selected) && (
          <aside className="rt-thread-list">
            <div className="rt-filters">
              <input
                className="rt-input"
                type="search"
                aria-label="Search conversations"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search conversations"
              />
              <div className="rt-row">
                {[
                  ['', 'All'],
                  ['unread', 'Unread'],
                  ['support', 'Support'],
                ].map(([id, label]) => (
                  <button
                    className="rt-filter"
                    key={id}
                    aria-pressed={filter === id}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {filtered.map((t: any) => (
              <button
                key={t.id}
                className="rt-thread"
                aria-current={thread?.id === t.id}
                onClick={() => set({ threadId: t.id })}
              >
                <span className="rt-thread-title">
                  <strong>{name(t)}</strong>
                  <small>{last(t)?.at && localDate(last(t).at)}</small>
                </span>
                <span>{t.subject}</span>
                <span className="rt-subtle">{last(t)?.text || 'Photo'}</span>
                {unread(t, s.me.id) > 0 && <span className="rt-unread">{unread(t, s.me.id)} unread</span>}
              </button>
            ))}
            {!filtered.length && (
              <Empty
                title={q || filter ? 'No matches' : 'No conversations yet'}
                body={
                  q || filter
                    ? 'Try another search or filter.'
                    : 'Open a rental or listing to start a conversation.'
                }
              />
            )}
          </aside>
        )}
        {(!compact || selected) && (
          <section className="rt-conversation">
            {compact && (
              <button className="rt-link rt-chat-back" onClick={() => set({})}>
                <ArrowLeft size={17} />
                All conversations
              </button>
            )}
            {thread || canStart ? (
              <>
                <div className="rt-chat-head">
                  <div>
                    <h2>{title}</h2>
                    <p>{subject}</p>
                  </div>
                  <div className="rt-row">
                    {booking && (
                      <Link to={bookingPath(s.me, booking.id)} className="rt-link">
                        Rental <ArrowUpRight size={16} />
                      </Link>
                    )}
                    {listing && (
                      <Link to={'/equipment/' + listing.slug} className="rt-link">
                        Listing <ArrowUpRight size={16} />
                      </Link>
                    )}
                    {booking && !thread?.support && !support && s.me.role !== 'support' && (
                      <button
                        className="rt-link"
                        onClick={() => set({ bookingId: booking.id, support: 'true' })}
                      >
                        <Headphones size={16} />
                        Support
                      </button>
                    )}
                  </div>
                </div>
                <div className="rt-chat-log" role="log" ref={box}>
                  {!thread && (
                    <Empty
                      title={support ? 'Open a support ticket' : 'Start a conversation'}
                      body={
                        support
                          ? 'This ticket is linked to your rental. It is shared with your assigned support agent.'
                          : 'Ask about the machine or confirm arrangements for your rental.'
                      }
                    />
                  )}
                  {thread?.messages.map((m: any) => {
                    const mine = m.userId === s.me.id
                    const seen = m.read.some((id: string) => id !== s.me.id)
                    return (
                      <div key={m.id} className={`rt-msg ${mine ? 'rt-mine' : ''}`}>
                        <strong>{m.name}</strong>
                        <div className="rt-bubble">
                          {m.text}
                          {m.files?.length > 0 && (
                            <div className="rt-row">
                              {m.files.map((src: string, i: number) => (
                                <a key={i} href={src} target="_blank" rel="noreferrer">
                                  <img src={src} alt={`Open photo ${i + 1}`} />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                        <span>
                          {localDate(m.at)}
                          {mine &&
                            (seen ? (
                              <>
                                <CheckCheck size={14} /> Read
                              </>
                            ) : (
                              <>
                                <Check size={14} /> Sent
                              </>
                            ))}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <Composer
                  key={thread?.id || params.toString()}
                  thread={thread}
                  booking={booking}
                  listing={listing}
                  support={thread?.support ?? support}
                  afterSend={(threadId) => set({ threadId }, { replace: true })}
                />
              </>
            ) : (
              <Empty
                title={selected ? 'Conversation unavailable' : 'Select a conversation'}
                body={
                  selected
                    ? 'Choose a conversation available to this account.'
                    : 'See rental details and replies here. Start a new enquiry from a listing or rental.'
                }
              />
            )}
          </section>
        )}
      </div>
    </main>
  )
}

export function Notifications({ local = false }: { local?: boolean }) {
  const { s, act } = useApp(),
    navigate = useNavigate()
  const [filter, setFilter] = useState('')
  const { pending, run, error } = useJob()
  const all = local ? s.mail : s.notifications
  const list = all.filter((m: any) => (filter === 'unread' ? !m.read : !filter || m.channel === filter))
  const filters = local
    ? [
        ['', 'All'],
        ['email', 'Email'],
        ['sms', 'SMS'],
      ]
    : [
        ['', 'All'],
        ['unread', 'Unread'],
      ]
  const mark = (m: any) => act('read', local ? { mailId: m.id } : { notificationId: m.id })
  return (
    <main className="rt-wrap rt-notifications">
      <div className="rt-section-head">
        <div>
          <h1>{local ? 'Local inbox' : 'Notifications'}</h1>
          <p>
            {local
              ? 'Email and SMS previews for this session. Nothing leaves the app.'
              : 'Your latest rental, account and message updates.'}
          </p>
        </div>
        {s.me && (
          <Link className="rt-link" to="/messages">
            <MessageSquareText size={16} />
            Messages
          </Link>
        )}
      </div>
      <div className="rt-box">
        <div className="rt-row">
          {filters.map(([id, label]) => (
            <button key={id} className="rt-filter" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
          {!local && all.some((m: any) => !m.read) && (
            <button
              className="rt-link"
              disabled={pending}
              onClick={() => run(() => act('read', { all: true }))}
            >
              Mark all read
            </button>
          )}
        </div>
        {error && <Notice error>{error}</Notice>}
        {list.length === 0 ? (
          <Empty
            title="You’re all caught up"
            body={
              local
                ? 'Local previews will appear here when a message is delivered.'
                : 'New alerts will appear here.'
            }
          />
        ) : (
          list.map((m: any) => {
            const path = m.url
              ? safeLocalPath(m.url, '')
              : m.bookingId && s.me
                ? bookingPath(s.me, m.bookingId)
                : ''
            const Icon = m.channel === 'sms' ? MessageCircle : m.channel === 'email' ? Mail : Bell
            const canMark = s.me && s.me.id === m.userId
            return (
              <article className="rt-notification" key={m.id}>
                <span className="rt-box-icon">
                  <Icon size={19} />
                </span>
                <div>
                  <strong>
                    {m.title} {!m.read && <span className="rt-unread">New</span>}
                  </strong>
                  <p>{m.text}</p>
                  <small>
                    {localDate(m.at, true)} ·{' '}
                    {m.channel === 'app' ? 'In app' : m.channel === 'sms' ? 'SMS preview' : 'Email preview'}
                  </small>
                  <div className="rt-row">
                    {path && (
                      <button
                        className="rt-link"
                        disabled={pending}
                        onClick={() =>
                          run(async () => {
                            if (!m.read && canMark) await mark(m)
                            navigate(path)
                          })
                        }
                      >
                        Open <ArrowUpRight size={15} />
                      </button>
                    )}
                    {!m.read && canMark && (
                      <button className="rt-link" disabled={pending} onClick={() => run(() => mark(m))}>
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })
        )}
      </div>
      {s.demo && (
        <Link className="rt-link" to={local ? '/notifications' : '/inbox'}>
          {local ? 'View in-app alerts' : 'Open email & SMS previews'} <ArrowRightIcon />
        </Link>
      )}
    </main>
  )
}
const ArrowRightIcon = () => <ArrowUpRight size={15} />
