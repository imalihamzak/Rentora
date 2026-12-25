import * as Controls from './controls.js'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  FileText,
  LifeBuoy,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  Warehouse,
} from 'lucide-react'
import { useApp, money } from './api'
import { CopyButton, Empty, Modal, Notice, Spinner, useJob } from './ui'
import {
  Dates,
  Fulfillment,
  Info,
  Photo,
  Quantity,
  QueryState,
  Quote,
  Reserve,
  date,
  find,
  iso,
  local,
  range,
  short,
  useRead,
} from './StoreKit'

const status: Record<string, string> = {
  hold: 'Checkout',
  pending: 'Awaiting approval',
  confirmed: 'Confirmed',
  ready: 'Ready',
  en_route: 'On the way',
  arrived: 'Driver arrived',
  delivered: 'Awaiting receipt',
  active: 'On rent',
  collecting: 'Collecting',
  collected: 'Return inspection',
  disputed: 'Under review',
  completed: 'Completed',
  cancelled: 'Canceled',
  expired: 'Expired',
  failed: 'Unsuccessful',
  rejected: 'Declined',
  no_show: 'No-show',
}
function Stamp({ b }: { b: any }) {
  return <span className={'st-badge st-' + b.status}>{status[b.status] || b.status}</span>
}
function Missing() {
  const { s } = useApp(),
    location = useLocation()
  return !s.me ? (
    <Navigate replace to={'/login?next=' + encodeURIComponent(location.pathname)} />
  ) : (
    <Empty
      title="Rental unavailable"
      body="This rental isn’t available to your current account."
      link="/bookings"
      label="My rentals"
    />
  )
}
function RentalItems({ b }: { b: any }) {
  const { s } = useApp()
  return (
    <div className="st-stack">
      {b.items.map((i: any) => {
        const l = find(s.listings, i.listingId)
        return (
          <div key={i.listingId} className="st-item">
            {l ? <Photo l={l} /> : <FileText size={28} />}
            <div>
              <b>
                {i.qty} × {i.title || l?.title}
              </b>
              <small>{[l?.model, ...i.addons].filter(Boolean).join(' · ')}</small>
              {i.unitIds?.length > 0 && <small>{i.unitIds.join(', ')}</small>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
function BasketPart({ old }: { old: any }) {
  const { s, act, toast } = useApp(),
    [v, set] = useState(old)
  const [transition, suspend] = useState(false)
  const vendor = find(s.vendors, old.vendorId),
    q = useRead('/quote', v, !transition),
    task = useJob()
  const rows = v.items.map((i: any) => find(s.listings, i.listingId))
  const update = (items: any[]) =>
    task.run(async () => {
      const baskets = s.cart
        .map((b: any) => (b === old ? { ...v, items } : b))
        .filter((b: any) => b.items.length)
      await act('cart', { baskets })
      set({ ...v, items })
      toast('Basket updated')
    })
  return (
    <div className="st-cols">
      <section className="panel st-stack">
        <h2>{vendor?.name || 'Rental company'}</h2>
        <Dates value={v} set={(d) => set({ ...v, ...d })} min={s.now} />
        {v.items.map((i: any, index: number) => (
          <div className="st-stack st-divide" key={i.listingId}>
            <div className="st-row">
              <RentalItems b={{ items: [i] }} />
              <button
                className="icon-btn"
                disabled={task.pending}
                aria-label="Remove from basket"
                onClick={() => update(v.items.filter((x: any) => x !== i))}
              >
                <Trash2 size={17} />
              </button>
            </div>
            <Quantity
              listing={rows[index]}
              item={i}
              change={(n) => set({ ...v, items: v.items.map((x: any) => (x === i ? n : x)) })}
            />
          </div>
        ))}
        <Fulfillment value={v} set={set} listings={rows} />
        <label className="field">
          Site instructions
          <textarea
            maxLength={1000}
            rows={2}
            value={v.notes || ''}
            onChange={(e) => set({ ...v, notes: e.target.value })}
          />
        </label>
        <button
          className="btn"
          onClick={() => update(v.items)}
          disabled={task.pending || JSON.stringify(old) === JSON.stringify(v)}
        >
          Save changes
        </button>
      </section>
      <aside className="panel st-stack">
        <h2>Rental quote</h2>
        <QueryState q={q} />
        <Quote q={q.data} />
        <Reserve basket={v} q={q.data} transition={suspend} />
      </aside>
    </div>
  )
}
export function Basket() {
  const { s } = useApp()
  return (
    <div className="st-stack st-page">
      <div className="st-row">
        <h1>Your basket</h1>
        <Link className="st-link" to="/search">
          Find equipment <ArrowRight size={17} />
        </Link>
      </div>
      {!s.cart.length ? (
        <Empty
          title="Your basket is empty"
          body="Choose rental dates on a listing to get a quote."
          link="/search"
          label="Browse equipment"
        />
      ) : (
        <>
          <p>
            Each vendor has a separate checkout, deposit and cancellation policy. Equipment is held only
            during checkout.
          </p>
          {s.cart.map((b: any) => (
            <BasketPart key={b.vendorId + JSON.stringify(b)} old={b} />
          ))}
        </>
      )}
      {s.bookings
        .filter((b: any) => b.status === 'hold' && b.renterId === s.me?.id)
        .map((b: any) => (
          <Link className="btn" key={b.id} to={'/checkout/' + b.id}>
            Resume checkout · {b.id}
          </Link>
        ))}
    </div>
  )
}
function Simulate({
  scenario,
  set,
  amend = false,
}: {
  scenario: string
  set: (v: string) => void
  amend?: boolean
}) {
  const { s } = useApp()
  return (
    <div className="st-stack">
      <div className="st-method">
        <CreditCard size={23} />
        <span>
          Sample payment method<small>Local simulation · No real charges</small>
        </span>
        <Check size={19} />
      </div>
      {s.demo && (
        <label className="field">
          Simulator outcome
          <Controls.Select
            aria-label="Simulator outcome"
            value={scenario}
            onChange={(e) => set(e.target.value)}
          >
            <option value="success">Success</option>
            <option value="decline">Decline</option>
            <option value="timeout">Timeout</option>
            {!amend && (
              <>
                <option value="authorization">Deposit authorization fails</option>
                <option value="duplicate">Duplicate payment event</option>
                <option value="late">Late payment event</option>
              </>
            )}
          </Controls.Select>
        </label>
      )}
    </div>
  )
}
function Delivery({ b }: { b: any }) {
  const { s } = useApp(),
    delivery = b.mode === 'delivery'
  return (
    <div className="st-stack">
      <div className="st-line">
        <CalendarDays size={19} />
        <div>
          <b>{range(b)} CT</b>
          <small>Austin time</small>
        </div>
      </div>
      <div className="st-line">
        {delivery ? <Truck size={20} /> : <Warehouse size={20} />}
        <div>
          <b>{delivery ? 'Delivery & collection' : 'Branch pickup & return'}</b>
          <small>{delivery ? b.address : find(s.branches, b.branchId)?.address}</small>
          {b.notes && <small>{b.notes}</small>}
        </div>
      </div>
    </div>
  )
}
function useBooking() {
  const { s } = useApp(),
    { id } = useParams()
  return s.me?.role === 'renter' ? s.bookings.find((b: any) => b.id === id && b.renterId === s.me.id) : null
}
export function Checkout() {
  const { s, act, refresh } = useApp(),
    b = useBooking(),
    task = useJob(),
    nav = useNavigate()
  const [terms, agree] = useState(false),
    [scenario, set] = useState('success'),
    [now, tick] = useState(Date.now())
  const seconds = Math.max(0, Math.ceil((Date.parse(b?.expiresAt) - now) / 1000))
  useEffect(() => {
    if (b?.status !== 'hold') return
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [b?.status])
  useEffect(() => {
    if (seconds === 0 && b?.status === 'hold') void refresh()
  }, [seconds, b?.status, refresh])
  if (!b) return <Missing />
  if (b.status !== 'hold' && task.pending)
    return (
      <div className="st-load">
        <Spinner /> Updating reservation…
      </div>
    )
  if (b.status === 'cancelled' && !b.termsAt) return <Navigate to="/cart" replace />
  if (b.status !== 'hold') return <Navigate to={'/bookings/' + b.id} replace />
  const vendor = find(s.vendors, b.vendorId)
  function submit() {
    task.run(async () => {
      await act('pay', { id: b.id, terms, scenario })
      nav('/bookings/' + b.id, { replace: true })
    })
  }
  function edit() {
    task.run(async () => {
      await act('cancel', { id: b.id, reason: 'Editing basket' })
      nav('/cart', { replace: true })
    })
  }
  return (
    <div className="st-page st-stack">
      <div className="st-mini">
        1 · Equipment <ChevronRight size={15} />
        <b>2 · Checkout</b>
        <ChevronRight size={15} />3 · Confirmation
      </div>
      <div className="st-row">
        <h1>Review & confirm</h1>
        <span className="st-timer">
          <Clock3 size={17} /> Held for {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </span>
      </div>
      {!seconds && (
        <Notice error>
          Checkout expired.{' '}
          <Link className="st-link" to="/cart">
            Check availability again
          </Link>
        </Notice>
      )}
      <div className="st-cols">
        <section className="st-stack">
          <div className="panel st-stack">
            <div className="st-row">
              <h2>{vendor?.name}</h2>
              <button className="st-link" disabled={task.pending} onClick={edit}>
                Release & edit
              </button>
            </div>
            <RentalItems b={b} />
            <Delivery b={b} />
          </div>
          <div className="panel st-stack">
            <h2>{b.quote.instant ? 'Payment' : 'Payment on approval'}</h2>
            {!b.quote.instant && (
              <Notice>
                This request needs vendor approval. Funds are only collected if accepted. The response
                deadline will appear on your rental.
              </Notice>
            )}
            <Simulate scenario={scenario} set={set} />
          </div>
        </section>
        <aside className="panel st-stack">
          <h2>Price breakdown</h2>
          <Quote q={b.quote} checkout />
          <p>{b.quote.terms}</p>
          <label className="st-check">
            <input type="checkbox" checked={terms} onChange={(e) => agree(e.target.checked)} />I agree to the
            rental terms and temporary deposit hold.
          </label>
          <button
            className="btn primary st-wide"
            disabled={!seconds || !terms || task.pending}
            onClick={submit}
          >
            {task.pending ? <Spinner /> : b.quote.instant ? 'Pay and reserve' : 'Send request'}{' '}
            <ArrowRight size={18} />
          </button>
          {task.error && (
            <Notice error>
              {task.error}{' '}
              <Link className="st-link" to="/cart">
                Back to basket
              </Link>
            </Notice>
          )}
        </aside>
      </div>
    </div>
  )
}
export function Bookings() {
  const { s } = useApp(),
    [filter, set] = useState(''),
    [search, text] = useState('')
  if (!s.me) return <Missing />
  const rows = s.bookings.filter(
    (b: any) =>
      b.renterId === s.me.id &&
      (!filter || b.status === filter) &&
      [b.id, find(s.vendors, b.vendorId)?.name, ...b.items.map((i: any) => i.title)]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  return (
    <div className="st-page st-stack">
      <div className="st-row">
        <h1>My rentals</h1>
        <Link className="btn solid" to="/search">
          Browse equipment
        </Link>
      </div>
      <div className="st-split">
        <input
          className="rt-input"
          type="search"
          placeholder="Search reference, vendor or machine"
          aria-label="Search rentals"
          value={search}
          onChange={(e) => text(e.target.value)}
        />
        <Controls.Select
          className="rt-input"
          value={filter}
          aria-label="Rental status"
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All statuses</option>
          {Object.entries(status).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Controls.Select>
      </div>
      {rows.map((b: any) => (
        <Link
          key={b.id}
          className="panel st-order"
          to={(b.status === 'hold' ? '/checkout/' : '/bookings/') + b.id}
        >
          <RentalItems b={b} />
          <div>
            <b>{find(s.vendors, b.vendorId)?.name}</b>
            <small>{range(b)} CT</small>
            <small>{b.id}</small>
          </div>
          <div>
            <Stamp b={b} />
            <small>{money(b.quote.total)} rental</small>
          </div>
          <ChevronRight size={20} />
        </Link>
      ))}
      {!rows.length && (
        <Empty title="No rentals found" body="Try another filter or book equipment for your next job." />
      )}
    </div>
  )
}
function Amend({ b, close, cancel = false }: { b: any; close: () => void; cancel?: boolean }) {
  const { s, act } = useApp(),
    task = useJob(),
    extend = b.status === 'active'
  const [v, set] = useState({ start: b.start, end: extend ? iso(local(b.end).plus({ days: 1 })) : b.end })
  const [scenario, simulate] = useState('success'),
    [reason, explain] = useState('')
  const q = useRead(cancel ? '/cancel' : '/change', cancel ? { id: b.id } : { id: b.id, ...v })
  const diff = (q.data?.total || 0) - b.quote.total
  return (
    <Modal title={cancel ? 'Cancel rental' : extend ? 'Extend rental' : 'Reschedule rental'} close={close}>
      <div className="st-stack">
        {!cancel && <Dates min={s.now} value={v} set={set} extend={extend} />}
        <QueryState q={q} />
        {q.data &&
          (cancel ? (
            <>
              <div className="st-row">
                Refund <b>{money(q.data.refund)}</b>
              </div>
              <div className="st-row">
                Retained <b>{money(q.data.retained)}</b>
              </div>
              <p>{b.quote.terms}</p>
              <label className="field">
                Cancellation reason
                <textarea rows={2} maxLength={600} value={reason} onChange={(e) => explain(e.target.value)} />
              </label>
            </>
          ) : (
            <>
              <Quote q={q.data} paid />
              <div className="st-row">
                {diff < 0 ? 'Refund' : 'Additional charge'}
                <b>{money(Math.abs(diff))}</b>
              </div>
              {diff > 0 && <Simulate scenario={scenario} set={simulate} amend />}
            </>
          ))}
        {!cancel && <p>Your original reservation stays in place until the revised quote succeeds.</p>}
        {task.error && <Notice error>{task.error}</Notice>}
        <button
          className={'btn ' + (cancel ? 'danger' : 'primary')}
          disabled={
            !q.data ||
            task.pending ||
            (cancel ? reason.trim().length < 3 : v.start === b.start && v.end === b.end)
          }
          onClick={() =>
            task.run(async () => {
              await act(
                cancel ? 'cancel' : 'change',
                cancel ? { id: b.id, reason } : { id: b.id, ...v, scenario },
              )
              close()
            })
          }
        >
          {cancel ? 'Confirm cancellation' : diff > 0 ? 'Pay and confirm change' : 'Confirm change'}
        </button>
      </div>
    </Modal>
  )
}
function Review({ b, close }: { b: any; close: () => void }) {
  const { act } = useApp(),
    task = useJob(),
    [rating, rate] = useState(5),
    [text, set] = useState('')
  return (
    <Modal title="Write a review" close={close}>
      <div className="st-stack">
        <div className="st-stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} aria-label={n + ' stars'} aria-pressed={rating === n} onClick={() => rate(n)}>
              <Star fill={n <= rating ? '#f5a33a' : 'none'} size={29} />
            </button>
          ))}
        </div>
        <label className="field">
          Your review
          <textarea rows={4} value={text} onChange={(e) => set(e.target.value)} maxLength={1200} />
        </label>
        <button
          className="btn solid"
          disabled={task.pending || text.trim().length < 3}
          onClick={() =>
            task.run(async () => {
              await act('review', { id: b.id, rating, text })
              close()
            })
          }
        >
          Submit review
        </button>
      </div>
    </Modal>
  )
}
function Evidence({ title, proof }: { title: string; proof: any }) {
  if (!proof) return null
  return (
    <div>
      <b>{title}</b>
      <small>
        {date(proof.at)} · {proof.hours} hr · {proof.fuel}% fuel
      </small>
      <small>
        {proof.condition} {proof.notes}
      </small>
      <Photos urls={proof.photos} />
    </div>
  )
}
function Photos({ urls }: { urls: string[] }) {
  return (
    <div className="st-proof">
      {urls?.map((src: string, i: number) => (
        <a key={i} href={src} target="_blank" rel="noreferrer">
          <img alt={'Evidence ' + (i + 1)} src={src} />
        </a>
      ))}
    </div>
  )
}
function Dispute({ b, d }: { b: any; d: any }) {
  const { act, upload, s } = useApp(),
    task = useJob(),
    [text, set] = useState(''),
    [photos, attach] = useState<string[]>([])
  const open = !['resolved', 'withdrawn'].includes(d.status)
  function send(name: string) {
    task.run(async () => {
      await act(name, { id: b.id, text, photos })
      set('')
      attach([])
    })
  }
  return (
    <section className="panel st-stack">
      <div className="st-row">
        <h2>Damage claim</h2>
        <span className="st-badge">{d.status}</span>
      </div>
      <b>
        {d.reason} · {money(d.amount)}
      </b>
      {d.items?.map((item: any, i: number) => (
        <div className="st-row" key={i}>
          {item.name}
          <b>{money(item.amount)}</b>
        </div>
      ))}
      <div className="st-split">
        <Evidence title="Before" proof={b.before} />
        <Evidence title="On return" proof={b.after} />
      </div>
      {d.comments
        .filter((c: any) => !c.internal)
        .map((c: any, i: number) => (
          <div key={i}>
            <small>
              {c.actor} · {date(c.at)}
            </small>
            {c.text}
            <Photos urls={c.photos} />
          </div>
        ))}
      {d.resolution != null && (
        <Info>
          Final adjustment · {money(d.resolution)}. The remaining {money(b.released)} was released.
        </Info>
      )}
      {open && (
        <>
          <p>The deposit remains on hold while this claim is under review.</p>
          <label className="field">
            Your response
            <textarea
              value={text}
              maxLength={1200}
              onChange={(e) => set(e.target.value)}
              placeholder="Describe what happened and include any evidence."
            />
          </label>
          <label className="field">
            Add evidence
            <Controls.FileChoice
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={task.pending}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file)
                  task.run(async () => {
                    const url = await upload(file)
                    attach([...photos, url])
                  })
              }}
            />
          </label>
          {s.sampleMode && (
            <button
              className="btn small"
              disabled={photos.includes('/api/v1/sample/3.svg')}
              onClick={() => attach([...photos, '/api/v1/sample/3.svg'])}
            >
              Use sample photo
            </button>
          )}
          <Photos urls={photos} />
          <div className="st-chips">
            {d.status === 'open' && (
              <button
                className="btn primary"
                disabled={task.pending || text.trim().length < 3}
                onClick={() => send('challenge')}
              >
                Challenge claim
              </button>
            )}
            <button
              className="btn"
              disabled={task.pending || text.trim().length < 3}
              onClick={() => send('comment')}
            >
              Add comment
            </button>
          </div>
        </>
      )}
    </section>
  )
}
function Finance({ b }: { b: any }) {
  const { s } = useApp(),
    events = s.events.filter((e: any) => e.bookingId === b.id)
  const docs = [
    ['agreement', 'Agreement', b.termsAt],
    ['invoice', 'Invoice', b.status !== 'failed' && b.captured],
    ['receipt', 'Receipt', b.captured],
    ['handover', 'Handover', b.proof],
    ['return', 'Return report', b.after],
    ['adjustment', 'Damage adjustment', b.damage],
    ['credit', 'Credit note', b.refund],
  ]
  return (
    <aside className="st-stack">
      <div className="panel st-stack">
        <div className="st-row">
          <h2>Payment</h2>
          <Stamp b={{ status: b.payment }} />
        </div>
        <Quote q={b.quote} paid />
        <div className="st-row">
          Captured rental<b>{money(b.captured)}</b>
        </div>
        {b.refund > 0 && (
          <div className="st-row">
            Refund<b>−{money(b.refund)}</b>
          </div>
        )}
        {b.damage > 0 && (
          <div className="st-row">
            Damage from hold<b>{money(b.damage)}</b>
          </div>
        )}
        <div className="st-row st-total">
          {b.status === 'completed' ? 'Final cost' : 'Paid to date'}
          <b>{money(b.captured - b.refund + b.damage)}</b>
        </div>
        <div className="st-row">
          Deposit held<b>{money(b.held)}</b>
        </div>
        <div className="st-row">
          Deposit released<b>{money(b.released)}</b>
        </div>
        <small>Simulated transactions · Released funds are not refunds.</small>
        {!!events.length && (
          <details>
            <summary>Transaction history</summary>
            {events.map((e: any) => (
              <div key={e.id} className="st-row">
                <small>
                  {date(e.at)} · {e.type}
                </small>
                <b>{money(e.amount)}</b>
              </div>
            ))}
          </details>
        )}
      </div>
      {docs.some(([, , show]) => show) && (
        <div className="panel st-stack">
          <h2>Documents</h2>
          {docs
            .filter(([, , show]) => show)
            .map(([type, name]) => (
              <a className="st-row st-link" key={type} href={'/api/v1/doc/' + b.id + '/' + type} download>
                <FileText size={16} />
                {name} PDF <Download size={16} />
              </a>
            ))}
        </div>
      )}
    </aside>
  )
}
export function Booking() {
  const { s, act } = useApp(),
    b = useBooking(),
    task = useJob(),
    [modal, set] = useState('')
  if (!b) return <Missing />
  const d = s.disputes.find((d: any) => d.bookingId === b.id),
    vendor = find(s.vendors, b.vendorId)
  const review = s.reviews.find((r: any) => r.bookingId === b.id),
    close = () => set('')
  const codeValid = b.code && (!b.codeExpires || Date.parse(b.codeExpires) > Date.now())
  const progress = [
    'confirmed',
    'ready',
    'en_route',
    'arrived',
    'delivered',
    'active',
    'collecting',
    'collected',
    'completed',
  ].filter((k) => b.mode === 'delivery' || !['en_route', 'arrived', 'collecting'].includes(k))
  const phase = progress.indexOf(b.status)
  return (
    <div className="st-page st-stack">
      <Link className="st-link" to="/bookings">
        My rentals <ChevronRight size={15} />
      </Link>
      <div className="st-row">
        <h1>Rental {b.id}</h1>
        <Stamp b={b} />
      </div>
      {phase >= 0 && (
        <div className="st-track">
          {progress.map((k, i) => (
            <div key={k} data-past={i <= phase} aria-current={phase === i ? 'step' : undefined}>
              {status[k]}
            </div>
          ))}
        </div>
      )}
      {b.reason && <Notice error={['failed', 'expired', 'rejected'].includes(b.status)}>{b.reason}</Notice>}
      {['failed', 'expired', 'rejected'].includes(b.status) && (
        <Link className="btn" to={s.cart.length ? '/cart' : '/search'}>
          Check availability again
        </Link>
      )}
      {b.status === 'pending' && (
        <Notice>
          Awaiting vendor approval. No charge until accepted.{' '}
          {b.expiresAt && 'Response due by ' + date(b.businessExpiry || b.expiresAt) + ' CT.'}
        </Notice>
      )}
      <div className="st-cols">
        <div className="st-stack">
          <section className="panel st-stack">
            <div className="st-row">
              <h2>{vendor?.name}</h2>
              <Link className="st-link" to={'/messages?bookingId=' + b.id}>
                <MessageSquare size={17} /> Message
              </Link>
            </div>
            <RentalItems b={b} />
            <Delivery b={b} />
            {b.status === 'hold' && (
              <Link className="btn primary" to={'/checkout/' + b.id}>
                Continue checkout
              </Link>
            )}
            {['ready', 'en_route', 'arrived'].includes(b.status) && (
              <div className="st-key">
                <b>Handover code</b>
                {codeValid ? (
                  <>
                    <div className="st-row">
                      <strong>{b.code}</strong>
                      <CopyButton text={String(b.code)} label="Copy code" />
                    </div>
                    <small>Share at handover only · Expires {date(b.codeExpires)} CT</small>
                  </>
                ) : null}
                <button
                  className="st-link"
                  disabled={task.pending}
                  onClick={() =>
                    task.run(async () => {
                      await act('code', { id: b.id })
                    })
                  }
                >
                  Get fresh code
                </button>
              </div>
            )}
            {['en_route', 'arrived', 'collecting'].includes(b.status) && (
              <div>
                <b>{b.status === 'collecting' ? 'Collection' : 'Delivery'} progress</b>
                <progress aria-label="Driver progress" max="100" value={b.route || 0} />{' '}
                <small>{b.route || 0}% · Simulated route</small>
              </div>
            )}
            {b.status === 'delivered' && (
              <>
                <Evidence title="Handover proof" proof={b.proof} />
                <button
                  className="btn primary"
                  disabled={task.pending}
                  onClick={() =>
                    task.run(async () => {
                      await act('acknowledge', { id: b.id })
                    })
                  }
                >
                  Confirm receipt
                </button>
              </>
            )}
            {b.overdue && (
              <Notice error>
                Scheduled return has passed. Please coordinate with the vendor.{' '}
                {b.lateProposal > 0 && (
                  <>The proposed late fee of {money(b.lateProposal)} has not been charged.</>
                )}
              </Notice>
            )}
            <div className="st-chips">
              {['confirmed', 'active'].includes(b.status) && (
                <button className="btn" onClick={() => set('change')}>
                  {b.status === 'active' ? 'Extend rental' : 'Reschedule'}
                </button>
              )}
              {['confirmed', 'ready', 'pending'].includes(b.status) && (
                <button className="btn" onClick={() => set('cancel')}>
                  Cancel rental
                </button>
              )}
              {b.status === 'completed' && !review && (
                <button className="btn primary" onClick={() => set('review')}>
                  <Star size={17} />
                  Write a review
                </button>
              )}
              <Link className="btn" to={'/messages?bookingId=' + b.id + '&support=1'}>
                <LifeBuoy size={17} />
                Get support
              </Link>
            </div>
            <details>
              <summary>Rental terms · v{b.quote.policyVersion || 1}</summary>
              <p>{b.quote.terms}</p>
              <p>Free cancellation until {date(b.quote.deadline)} CT.</p>
            </details>
          </section>
          {review && (
            <section className="panel st-stack">
              <h2>Your review · {review.rating}/5</h2>
              <p>{review.text}</p>
              {review.reply && <small>Vendor response · {review.reply}</small>}
            </section>
          )}
          {d ? (
            <Dispute b={b} d={d} />
          ) : (
            b.before && (
              <section className="panel st-stack">
                <h2>Condition record</h2>
                <div className="st-split">
                  <Evidence title="Departure" proof={b.before} />
                  <Evidence title="Return" proof={b.after} />
                </div>
              </section>
            )
          )}
          <section className="panel st-stack">
            <h2>Rental timeline</h2>
            <ol className="st-log">
              {[...b.timeline].reverse().map((t: any, i: number) => (
                <li key={i}>
                  <b>{t.text}</b>
                  <small>
                    {t.actor} · {date(t.at)} CT
                  </small>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <Finance b={b} />
      </div>
      {modal === 'review' ? (
        <Review b={b} close={close} />
      ) : (
        modal && <Amend b={b} close={close} cancel={modal === 'cancel'} />
      )}
    </div>
  )
}
