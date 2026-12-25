import * as Controls from './controls.js'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DateTime } from 'luxon'
import {
  ArrowRight,
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Star,
  Truck,
  Warehouse,
  Zap,
} from 'lucide-react'
import { useApp, api, money } from './api'
import { Equipment } from './Equipment'
import { Notice, Spinner, useJob } from './ui'

export type Interval = { start: string; end: string }
export const find = (rows: any[], id: string) => rows.find((r) => r.id === id)
export const short = (n: number) => money(n).replace(/\.00$/, '')
export const local = (d: string) => DateTime.fromISO(d, { zone: 'America/Chicago' })
export const iso = (d: DateTime) => d.toUTC().toISO() || ''
export const date = (d: string, format = 'MMM d, h a') => local(d).toFormat(format)
export const range = (q: Interval) => date(q.start) + ' – ' + date(q.end)
export const hours = (n: number) => (n % 12 || 12) + (n >= 12 ? ' PM' : ' AM')
export const demoAddress = '122 Barton Springs Rd, Austin, TX'
const areas = [
  'Austin, TX',
  'North Austin, TX',
  'South Austin, TX',
  'East Austin, TX',
  'West Austin, TX',
  'Round Rock, TX',
  'Cedar Park, TX',
]
const sites = [
  demoAddress,
  '820 East 7th St, Austin, TX',
  '400 South Lamar Blvd, Austin, TX',
  '8100 Burnet Rd, Austin, TX',
]
function heldByRenter(s: any, payload: any) {
  return s.bookings.find(
    (b: any) =>
      b.status === 'hold' &&
      b.renterId === s.me?.id &&
      b.vendorId === payload.vendorId &&
      Date.parse(b.start) === Date.parse(payload.start) &&
      Date.parse(b.end) === Date.parse(payload.end) &&
      b.items.some((item: any) => payload.items.some((i: any) => i.listingId === item.listingId)),
  )
}
export function useRead(path: string, payload: any, enabled = true) {
  const { s } = useApp()
  const held = path === '/quote' && heldByRenter(s, payload)
  const query = useQuery({
    queryKey: ['store', s.id, s.me?.id, s.version, path, payload],
    queryFn: ({ signal }) => api(path, payload, signal),
    retry: false,
    enabled: enabled && !held,
    staleTime: 12000,
  })
  return held ? { ...query, data: null, isPending: false, held } : query
}
export function when(s: any, params: URLSearchParams): Interval {
  const future = local(s.now).plus({ days: 2 }).startOf('day').plus({ hours: 9 })
  const start = params.get('start') || (+local(s.start) > +local(s.now) ? s.start : iso(future))
  return {
    start,
    end: params.get('end') || (start === s.start ? s.end : iso(local(start).plus({ days: 2 }))),
  }
}
export const params = (o: any) => '?' + new URLSearchParams(o).toString()
export function QueryState({ q }: { q: any }) {
  if (q.isError)
    return (
      <Notice error>
        {q.error.message}{' '}
        <button className="st-link" onClick={() => q.refetch()}>
          Try again
        </button>
      </Notice>
    )
  if (q.isPending)
    return (
      <div className="st-load" role="status">
        <Spinner /> Checking availability…
      </div>
    )
  return null
}
export function Dates({
  value,
  set,
  min,
  compact = false,
  extend = false,
}: {
  value: Interval
  set: (v: Interval) => void
  min: string
  compact?: boolean
  extend?: boolean
}) {
  const d = local(value.start),
    e = local(value.end)
  function change(which: 'start' | 'end', day: string, hour: number) {
    const fresh = DateTime.fromISO(day, { zone: 'America/Chicago' }).set({
      hour,
      minute: 0,
      second: 0,
      millisecond: 0,
    })
    if (!fresh.isValid) return
    const next = { start: value.start, end: value.end, [which]: iso(fresh) }
    if (which === 'start' && fresh >= e) next.end = iso(fresh.plus({ days: 2 }))
    set(next)
  }
  return (
    <Controls.RentalDates
      start={d}
      end={e}
      reference={min ? local(min).toISODate() : undefined}
      compact={compact}
      extend={extend}
      change={change}
    />
  )
}
export function SearchBar({ home = false, close }: { home?: boolean; close?: () => void }) {
  const { s } = useApp(),
    [p] = useSearchParams(),
    nav = useNavigate()
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 670px)').matches
  const [q, setQ] = useState(p.get('q') || ''),
    [area, setArea] = useState(p.get('address') || areas[0]),
    [v, setV] = useState(when(s, p))
  return (
    <Controls.Form
      className={`st-search ${home ? 'st-homebar' : ''}`}
      onSubmit={(ev) => {
        ev.preventDefault()
        const out = new URLSearchParams(home ? '' : p)
        if ((out.get('q') || '') !== q.trim()) out.delete('category')
        for (const [k, val] of Object.entries({ ...v, q: q.trim(), address: area.trim() || areas[0] }))
          val ? out.set(k, val) : out.delete(k)
        close?.()
        nav('/search?' + out)
      }}
    >
      <label>
        <span>
          <Search size={17} />
          Equipment
        </span>
        <Controls.Suggestions
          label="Equipment"
          mark="search"
          items={['Mini excavator', ...s.categories]}
          type="search"
          placeholder={mobile ? 'Search tools' : 'What do you need?'}
          value={q}
          onChange={(ev) => setQ(ev.target.value)}
          maxLength={100}
        />
      </label>
      <label>
        <span>
          <MapPin size={17} />
          Location
        </span>
        <Controls.Suggestions
          label="Location"
          mark="pin"
          items={areas}
          value={area}
          onChange={(ev) => setArea(ev.target.value)}
          maxLength={120}
        />
      </label>
      <Dates min={s.now} value={v} set={setV} compact />
      <button className="btn primary">
        <Search size={20} />
        Search
      </button>
    </Controls.Form>
  )
}
export function Rating({ listingId, vendorId }: { listingId?: string; vendorId?: string }) {
  const { s } = useApp()
  const items = s.reviews.filter(
    (r: any) => !r.hidden && (listingId ? r.listingId === listingId : r.vendorId === vendorId),
  )
  return (
    <span className="st-rating">
      <Star size={15} fill="#f5a33a" stroke="#bc6e02" />
      {items.length ? (
        <>
          {(items.reduce((a: number, r: any) => a + r.rating, 0) / items.length).toFixed(1)}{' '}
          <small>({items.length})</small>
        </>
      ) : (
        'New'
      )}
    </span>
  )
}
export function Photo({ l, className, view = 0 }: { l: any; className?: string; view?: number }) {
  if (l?.images?.[view]) return <img className={className} alt={l.title} src={l.images[view]} />
  return <Equipment className={className} listing={l} />
}
export function Favorite({ l }: { l: any }) {
  const { s, act } = useApp(),
    task = useJob(),
    saved = s.favorites.includes(l.id)
  if (s.me && s.me.role !== 'renter') return null
  return (
    <button
      className="st-heart"
      disabled={task.pending}
      aria-pressed={saved}
      aria-label={(saved ? 'Remove from saved · ' : 'Save · ') + l.title}
      onClick={() =>
        task.run(async () => {
          await act('favorite', { listingId: l.id })
        })
      }
    >
      <Heart size={19} fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}
export function useCompare() {
  const { s, toast } = useApp()
  const key = 'compare-' + s.id
  let selected: string[] = []
  try {
    selected = (JSON.parse(sessionStorage.getItem(key) || '[]') as string[]).filter((id) =>
      find(s.listings, id),
    )
  } catch {
    /* Browser has no saved shortlist. */
  }
  const [ids, set] = useState(selected)
  function toggle(id: string) {
    if (!ids.includes(id) && ids.length >= 3) {
      toast('Compare up to 3 machines. Remove one to add another.', true)
      return
    }
    const next = ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]
    set(next)
    sessionStorage.setItem(key, JSON.stringify(next))
  }
  return { ids, toggle }
}
export function CompareBar({ c, v }: { c: any; v: Interval }) {
  const { s } = useApp()
  return c.ids.length ? (
    <div className="st-tray">
      {c.ids.map((id: string) => (
        <button
          key={id}
          className="st-chip"
          onClick={() => c.toggle(id)}
          aria-label={'Remove ' + find(s.listings, id)?.title}
        >
          <span>{find(s.listings, id)?.title}</span> ×
        </button>
      ))}
      <Link className="btn solid small" to={'/compare' + params(v)}>
        <Scale size={17} /> Compare ({c.ids.length})
      </Link>
    </div>
  ) : null
}
export function Card({
  l,
  v,
  a,
  c,
  hover,
  choose,
  active = false,
}: {
  l: any
  v: Interval
  a: any
  c: any
  hover?: (id: string) => void
  choose?: () => void
  active?: boolean
}) {
  const { s } = useApp(),
    [search] = useSearchParams()
  const vendor = find(s.vendors, l.vendorId),
    available = a?.available
  const method = search.get('mode'),
    site = search.get('address')
  const target = {
    ...v,
    ...(method ? { mode: method } : {}),
    ...(site && site !== 'Austin, TX' ? { site } : {}),
  }
  return (
    <article
      id={'card-' + l.id}
      className={`st-card${active ? ' st-active' : ''}`}
      onMouseEnter={() => hover?.(l.id)}
      onFocus={() => hover?.(l.id)}
    >
      <Link to={'/equipment/' + l.slug + params(target)} className="st-open">
        <div className="st-photo">
          <Photo l={l} />
          {l.instant && (
            <span className="st-instant">
              <Zap size={13} fill="currentColor" /> Instant book
            </span>
          )}
        </div>
        <div className="st-pad">
          <div className="st-row">
            <small>{vendor?.name}</small>
            <Rating listingId={l.id} />
          </div>
          <h3>{l.title}</h3>
          <div className="st-mini">
            <MapPin size={14} />
            {a?.distance != null ? Number(a.distance).toFixed(1) + ' mi' : 'Austin, TX'}
            {l.delivery && (
              <>
                <span>·</span>
                <Truck size={15} />
                Delivery
              </>
            )}
          </div>
          <div className="st-row st-base">
            <span>
              <b>{short(l.daily)}</b> / day
            </span>
            <span>
              {a?.price != null && available
                ? short(a.price) + ' rental'
                : a
                  ? available
                    ? 'Available'
                    : 'Check dates'
                  : ''}
            </span>
          </div>
        </div>
      </Link>
      <Favorite l={l} />
      <div className="st-row st-compare">
        <label>
          <input type="checkbox" checked={c.ids.includes(l.id)} onChange={() => c.toggle(l.id)} />
          Compare
        </label>
        {choose ? (
          <button className="st-link" onClick={choose}>
            Locate on map
          </button>
        ) : (
          <span>{available ? available + ' available' : ''}</span>
        )}
      </div>
    </article>
  )
}
export function Quote({
  q,
  children,
  checkout = false,
  paid = false,
}: {
  q: any
  children?: ReactNode
  checkout?: boolean
  paid?: boolean
}) {
  if (!q) return null
  return (
    <div className="st-quote">
      {q.lines.map((line: any) => (
        <div key={line.listingId} className="st-row">
          <span>
            {line.qty > 1 ? line.qty + ' × ' : ''}
            {line.title}
            <small>{line.rate}</small>
          </span>
          <b>{money(line.rental)}</b>
        </div>
      ))}
      {[
        [q.addons, 'Accessories'],
        [q.extra, 'Additional fees'],
        [q.delivery, 'Delivery'],
        [q.collection, 'Collection'],
      ].map(([n, label]) =>
        n > 0 ? (
          <div className="st-row" key={label}>
            {label}
            <b>{money(n)}</b>
          </div>
        ) : null,
      )}
      <div className="st-row st-total">
        {paid ? 'Original rental' : q.instant ? 'Charged now' : 'Charged on approval'}
        <b>{money(q.total)}</b>
      </div>
      <div className="st-row">
        <span>
          Temporary hold<small>Released after inspection</small>
        </span>
        <b>{money(q.deposit)}</b>
      </div>
      {checkout && (
        <div className="st-row st-commit">
          Total funds required <b>{money(q.total + q.deposit)}</b>
        </div>
      )}
      {children}
      {!paid && (
        <div className="st-mini">
          <ShieldCheck size={16} /> Free cancellation until {date(q.deadline)} CT
        </div>
      )}
    </div>
  )
}
export function Fulfillment({
  value,
  set,
  listings,
}: {
  value: any
  set: (v: any) => void
  listings: any[]
}) {
  return (
    <div className="st-stack">
      <div className="st-options">
        {(['delivery', 'pickup'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            disabled={listings.some((l) => !l?.[mode])}
            aria-pressed={value.mode === mode}
            onClick={() => set({ ...value, mode })}
          >
            {mode === 'delivery' ? (
              <>
                <Truck size={17} />
                Delivery
              </>
            ) : (
              <>
                <Warehouse size={17} />
                Pickup
              </>
            )}
          </button>
        ))}
      </div>
      {value.mode === 'delivery' && (
        <>
          <label className="field">
            Delivery & collection address
            <Controls.Suggestions
              label="Delivery & collection address"
              mark="pin"
              items={sites}
              value={value.address}
              onChange={(e) => set({ ...value, address: e.target.value })}
              placeholder={demoAddress}
              maxLength={180}
            />
          </label>
        </>
      )}
    </div>
  )
}
export function Quantity({
  item,
  listing: l,
  change,
}: {
  item: any
  listing: any
  change: (next: any) => void
}) {
  return (
    <div className="st-stack">
      <div className="st-row">
        <b>Quantity</b>
        <div className="st-qty">
          <button
            aria-label="Decrease quantity"
            disabled={item.qty <= 1}
            onClick={() => change({ ...item, qty: item.qty - 1 })}
          >
            <Minus size={16} />
          </button>
          {item.qty}
          <button
            aria-label="Increase quantity"
            disabled={item.qty >= 20}
            onClick={() => change({ ...item, qty: item.qty + 1 })}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      {!!l?.addons?.length && (
        <details className="st-extras">
          <summary>
            Accessories{item.addons.length ? ' · ' + item.addons.length + ' selected' : ' (optional)'}
          </summary>
          {l.addons.map((a: any) => (
            <label className="st-check" key={a.name}>
              <input
                type="checkbox"
                checked={item.addons.includes(a.name)}
                onChange={(e) =>
                  change({
                    ...item,
                    addons: e.target.checked
                      ? [...item.addons, a.name]
                      : item.addons.filter((n: string) => n !== a.name),
                  })
                }
              />
              {a.name} <span>+{short(a.price)} each</span>
            </label>
          ))}
        </details>
      )}
    </div>
  )
}
export function Reserve({
  basket,
  q,
  add = false,
  transition,
}: {
  basket: any
  q: any
  add?: boolean
  transition: (active: boolean) => void
}) {
  const { s, act, toast } = useApp(),
    nav = useNavigate(),
    task = useJob()
  const guest = !s.me
  const held = heldByRenter(s, basket)
  if (held)
    return (
      <div className="st-stack">
        <Notice>
          You already have an active checkout for these dates. Resume it to pay or release the hold before
          editing.
        </Notice>
        <Link className="btn primary st-wide" to={'/checkout/' + held.id}>
          Resume checkout
        </Link>
      </div>
    )
  const old = s.cart.find((b: any) => b.vendorId === basket.vendorId)
  const others =
    old?.items.filter((i: any) => !basket.items.some((j: any) => j.listingId === i.listingId)) || []
  function submit(cartOnly: boolean) {
    task.run(async () => {
      transition(true)
      try {
        const next = { ...basket, items: add ? [...others, ...basket.items] : basket.items }
        const baskets = [...s.cart.filter((b: any) => b.vendorId !== basket.vendorId), next]
        if (JSON.stringify(old) !== JSON.stringify(next)) await act('cart', { baskets })
        if (cartOnly || guest || (add && others.length)) {
          if (guest && !cartOnly) nav('/login?next=/cart')
          else {
            toast('Basket updated')
            nav('/cart')
          }
          return
        }
        const hold = await act('hold', next)
        nav('/checkout/' + hold.id)
      } catch (error) {
        transition(false)
        throw error
      }
    })
  }
  if (s.me && s.me.role !== 'renter') return <Notice>Switch to a renter account to reserve equipment.</Notice>
  return (
    <div className="st-stack">
      <button className="btn primary st-wide" onClick={() => submit(false)} disabled={!q || task.pending}>
        {task.pending ? (
          <Spinner />
        ) : (
          <>
            {guest
              ? 'Sign in to reserve'
              : add && others.length
                ? 'Combine and review basket'
                : q?.instant === false
                  ? 'Request to book'
                  : 'Reserve now'}{' '}
            <ArrowRight size={18} />
          </>
        )}
      </button>
      {add && (
        <button className="btn" onClick={() => submit(true)} disabled={!q || task.pending}>
          {old?.items.some((i: any) => i.listingId === basket.items[0].listingId)
            ? 'Update basket'
            : 'Add to basket'}
        </button>
      )}
      {add && !!others.length && (
        <small>Your other items from this vendor will use these dates and fulfillment method.</small>
      )}
      {task.error && (
        <Notice error>
          {task.error}{' '}
          <Link className="st-link" to="/cart">
            Review basket
          </Link>
        </Notice>
      )}
    </div>
  )
}
export function Info({ children }: { children: ReactNode }) {
  return (
    <div className="st-info">
      <Check size={17} />
      <div>{children}</div>
    </div>
  )
}
