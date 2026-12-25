import * as Controls from './controls.js'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Expand,
  List,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Truck,
  X,
} from 'lucide-react'
import { money, useApp } from './api'
import { Empty, Modal, Notice } from './ui'
import { Equipment } from './Equipment'
import {
  Card,
  CompareBar,
  Dates,
  Favorite,
  Fulfillment,
  Photo,
  Quantity,
  QueryState,
  Quote,
  Rating,
  Reserve,
  SearchBar,
  date,
  demoAddress,
  find,
  hours,
  iso,
  local,
  params,
  range,
  short,
  useCompare,
  useRead,
  when,
  type Interval,
} from './StoreKit'
import { Basket, Booking, Bookings, Checkout } from './Rentals'
import './store.css'

function Skyline() {
  return (
    <svg className="st-sky" viewBox="0 0 900 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="629" cy="156" r="128" fill="#f7cf84" />
      <circle cx="629" cy="156" r="148" fill="none" stroke="#ffecad" opacity=".25" />
      <path
        d="M295 105h237l-42-4-25-6-41 4-32-3zm405-26h240l-60-16-58 8-23-6zM601 126h316l-124-9z"
        fill="#fff2b7"
        opacity=".27"
      />
      <path
        d="M0 238l203-33 95 17 78-22 34 6 48-17 95 31 64-38 45 3 63-25 39 5 37-22 93 18 50-10v195H0z"
        fill="#718774"
        opacity=".65"
      />
      <g fill="#466957">
        {Array.from({ length: 39 }, (_, i) => {
          const n = 7 + ((i * 23) % 39)
          return <rect key={i} x={300 + i * 16} y={230 - n} width={13 + (i % 8)} height={n} />
        })}
        <path d="M448 221v-64l6-3v-22l7-2 5 22 6 3v70zm48 0v-75l16-6v89zm296 0v-77l20 8v78zm28 0v-54l18-7v82z" />
      </g>
      <g stroke="#3b594b" opacity=".9" fill="none" strokeWidth="2">
        <path d="M860 211V111h-6v100M780 111h123v-5H781zm8-5l69-27 35 27m-36-27v31m-66 1v39h2v-39" />
        <path d="M325 232V150h-4v82m-30-82h98v-4h-98zm95-4l-63-19-31 19m31-19v23m57 0v34" />
      </g>
      <path
        d="M0 245l78-10 94 6 97-21 133-1 118 20 130-23 44 8 68-11 40 5 30-12 69-6v140H0z"
        fill="#274e41"
      />
      <path d="M280 294l85-19 54-5 54-17 41 3 39-13 130 11 102-2 44-16 65 5 34-7v123H279z" fill="#c8aa77" />
      <path d="M392 294l260-15-22-6 290-16v95H331z" fill="#e0bf89" />
      <path d="M431 311l189-19 97 10 104-9 90 6v41H348z" fill="#b99864" />
      <path d="M505 316l242-17 197 8m-401-20l269-18" stroke="#ead5a0" strokeWidth="3" opacity=".5" />
      <defs>
        <linearGradient id="st-fade">
          <stop stopColor="#123b32" />
          <stop offset=".27" stopColor="#123b32" />
          <stop offset=".6" stopColor="#123b32" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="900" height="340" fill="url(#st-fade)" />
    </svg>
  )
}
function Section({ title, to, label }: { title: string; to?: string; label?: string }) {
  return (
    <div className="st-row st-section">
      <h2>{title}</h2>
      {to && (
        <Link className="st-link" to={to}>
          {label || 'View all'} <ArrowRight size={16} />
        </Link>
      )}
    </div>
  )
}
const catalog = (s: any): any[] =>
  s.listings.filter((l: any) => l.status === 'approved' && find(s.vendors, l.vendorId)?.status === 'approved')
function Home() {
  const { s } = useApp(),
    v = when(s, new URLSearchParams()),
    availability = useRead('/availability', v),
    c = useCompare()
  const listings = catalog(s),
    results = listings
      .filter((l) => availability.data?.[l.id]?.available)
      .sort(
        (a, b) =>
          Number(b.id === 'mini-excavator') - Number(a.id === 'mini-excavator') ||
          Number(b.featured) - Number(a.featured),
      )
  const picks = [...new Set(results.map((l) => l.category))]
    .map((cat) => results.find((l) => l.category === cat))
    .slice(0, 4)
  return (
    <>
      <section className="st-hero">
        <Skyline />
        <Equipment
          listing={{ category: 'Excavators', title: 'Compact excavator at a jobsite in Austin' }}
          className="st-machine"
        />
        <div className="st-copy">
          <div>
            <MapPin size={16} /> Austin, Texas
          </div>
          <h1>
            Rent the right machine
            <br /> for the job<span>.</span>
          </h1>
          <p>Compare local rentals. Get it delivered or pick it up.</p>
        </div>
      </section>
      <SearchBar home />
      <section id="categories">
        <Section title="Browse by category" to="/search" label="All equipment" />
        <div className="st-cats">
          {s.categories.map((category: string) => (
            <Link key={category} to={'/search' + params({ category })}>
              <Equipment listing={{ category }} />
              <span>{category}</span>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <Section title="Available in Austin" to={'/search' + params(v)} label="See all" />
        <QueryState q={availability} />
        <div className="st-grid">
          {picks.map((l) => (
            <Card key={l.id} l={l} a={availability.data[l.id]} v={v} c={c} />
          ))}
        </div>
        {!availability.isPending && !picks.length && (
          <Empty title="No matches on these dates" body="Try another time in the search above." />
        )}
        <CompareBar v={v} c={c} />
      </section>
    </>
  )
}
function AreaMap({
  list,
  v,
  hot,
  setHot,
  a,
}: {
  list: any[]
  v: Interval
  hot: string
  setHot: (id: string) => void
  a: any
}) {
  const { s } = useApp(),
    [zoom, setZoom] = useState(1)
  const l = find(list, hot) || list[0],
    b = find(s.branches, l?.branchId)
  const groups = s.branches.filter((x: any) => list.some((row) => row.branchId === x.id))
  return (
    <aside className="st-map">
      <svg
        className="st-atlas"
        viewBox="0 0 520 630"
        preserveAspectRatio="none"
        style={{ transform: `scale(${zoom})` }}
        aria-hidden
      >
        <defs>
          <pattern
            id="st-blocks"
            width="41"
            height="34"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-21)"
          >
            <rect width="40" height="33" fill="none" stroke="#fff" strokeWidth="3" />
            <path d="M0 16h40" stroke="white" />
          </pattern>
        </defs>
        <rect width="520" height="630" fill="#eeece0" />
        <rect width="520" height="630" fill="url(#st-blocks)" />
        <path
          d="M0 64l91 24 50 69-64 47 24 46-101 36zm342 349l50 33 95-12 49-31v111l-127 32zm43-361l96 91-17 71-44-29-59-79zM1 383l79-68 62 31-36 71-115 56z"
          fill="#d4e4c9"
        />
        <path
          d="M-5 130Q91 240 14 247t58 48q62-22 72 27 33 30 116 1 40-18 74 28t71 25q54-8 37-60 37-36 104 58"
          stroke="#9dcdde"
          strokeWidth="20"
          fill="none"
        />
        <path
          d="M30-12l133 184 36 127-39 173-86 179M205-25l57 160 74 55-47 136 59 105 99 150M35 531L283 165l243-40M-39 181l322 93 143-58 136 62M-56 471l299-96 269 29M343-17l-37 90-23 92 6 161-37 195-85 126"
          stroke="#fff"
          strokeWidth="8"
          fill="none"
        />
        <path
          d="M343-17l-37 90-23 92 6 161-37 195-85 126M-39 181l322 93 143-58 136 62M35 531L283 165l243-40"
          stroke="#edd2a2"
          strokeWidth="4"
          fill="none"
        />
        <g fill="#5a7069" textAnchor="middle" fontSize="15" fontWeight="550">
          <text x="258" y="301" fontSize="27" fontWeight="800">
            Austin
          </text>
          <text x="357" y="99">
            North Austin
          </text>
          <text x="80" y="254">
            West Lake Hills
          </text>
          <text x="405" y="337">
            East Austin
          </text>
          <text x="225" y="455">
            South Austin
          </text>
          <text x="191" y="177">
            Allandale
          </text>
          <text x="336" y="558">
            Bluff Springs
          </text>
          <text x="117" y="380" fill="#567c87" fontStyle="italic" transform="rotate(-18 117 380)">
            Colorado River
          </text>
        </g>
      </svg>
      <b>Demo map · Austin</b>
      <div className="st-zoom">
        <button
          className="icon-btn small"
          aria-label="Zoom in"
          disabled={zoom >= 1.8}
          onClick={() => setZoom(zoom + 0.3)}
        >
          <Plus size={18} />
        </button>
        <button
          aria-label="Zoom out"
          className="icon-btn small"
          disabled={zoom <= 1}
          onClick={() => setZoom(zoom - 0.3)}
        >
          <Minus size={18} />
        </button>
      </div>
      {groups.map((x: any) => {
        const all = list.filter((row) => row.branchId === x.id),
          selected = b?.id === x.id
        const pin = selected ? l : all[0],
          index = all.indexOf(pin)
        const pos = (d: number) => Math.min(83, Math.max(14, 50 + d * zoom)) + '%'
        return (
          <button
            key={x.id}
            data-rc-tip={x.name + ' · cycle through ' + all.length + ' offers'}
            className={'st-pin' + (selected ? ' st-on' : '')}
            style={{ left: pos((x.lng + 97.743) * 400), top: pos((30.267 - x.lat) * 270) }}
            onClick={() => {
              const next = all[selected ? (index + 1) % all.length : 0].id
              setHot(next)
              const card = document.getElementById('card-' + next)
              if (card?.offsetWidth) card.scrollIntoView({ block: 'nearest' })
            }}
          >
            {short(pin.daily)}
            {all.length > 1 ? ' · ' + (index + 1) + '/' + all.length : ''}
          </button>
        )
      })}
      {l && (
        <Link to={'/equipment/' + l.slug + params(v)} className="st-pop">
          <Photo l={l} />
          <span>
            <b>{l.title}</b>
            <small>
              {b?.name} · {a[l.id]?.distance} mi
            </small>
            {short(l.daily)} / day
          </span>
          <ArrowUpRight size={19} />
        </Link>
      )}
    </aside>
  )
}
function matches(q: string, l: any, v: any) {
  const terms = (t: string) =>
    t
      .toLowerCase()
      .replace(/\b(digger|backhoe|trackhoe)s?\b/g, 'excavator')
      .replace(/\bbobcat(s)?\b/g, 'skid steer')
      .replace(/power wash/g, 'pressure wash')
      .replace(/cement/g, 'concrete')
      .replace(/cherry picker/g, 'lift')
      .replace(/s\b/g, '')
      .replace(/[^a-z0-9.]+/g, ' ')
  const text = terms(
    [l.title, l.category, l.model, v?.name, l.capacity, l.description, Object.values(l.specs).join(' ')].join(
      ' ',
    ),
  )
  return terms(q)
    .split(' ')
    .every((w) => text.includes(w))
}
function SearchResults() {
  const { s } = useApp(),
    [p, set] = useSearchParams(),
    c = useCompare(),
    [filters, show] = useState(false),
    [edit, setEdit] = useState(false),
    [hover, setHover] = useState('')
  const [mobileMap, setMap] = useState(false)
  const get = (k: string) => p.get(k) || '',
    v = when(s, p),
    q = get('q'),
    area = get('address') || 'Austin, TX',
    mode = get('mode')
  const availability = useRead('/availability', {
    ...v,
    address: area,
    ...(mode ? { mode } : {}),
    q,
    search: true,
  })
  const a = availability.data || {},
    ratings: any = {}
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(p)
    value ? next.set(key, value) : next.delete(key)
    set(next, { replace: true, preventScrollReset: true })
  }
  const rows = catalog(s)
    .filter((l) => {
      const reviews = s.reviews.filter((r: any) => !r.hidden && r.listingId === l.id)
      ratings[l.id] = reviews.length
        ? reviews.reduce((t: number, r: any) => t + r.rating, 0) / reviews.length
        : 0
      const details = [l.capacity, l.model, ...Object.entries(l.specs).flat()].join(' ').toLowerCase()
      return (
        a[l.id] &&
        (get('unavailable') || a[l.id].available) &&
        matches(q, l, find(s.vendors, l.vendorId)) &&
        (!get('category') || l.category === get('category')) &&
        (!get('instant') || l.instant) &&
        (!mode || l[mode]) &&
        (!get('distance') || a[l.id].distance <= Number(get('distance'))) &&
        l.daily >= 100 * Number(get('min')) &&
        (!get('max') || l.daily <= 100 * Number(get('max'))) &&
        ratings[l.id] >= Number(get('rating')) &&
        details.includes(get('spec').toLowerCase())
      )
    })
    .sort((x, y) => {
      switch (get('sort')) {
        case 'proximity':
          return a[x.id].distance - a[y.id].distance
        case 'price':
          return a[x.id].price - a[y.id].price
        case 'rating':
          return ratings[y.id] - ratings[x.id]
        default:
          return (
            Number(y.id === 'mini-excavator') - Number(x.id === 'mini-excavator') ||
            Number(y.featured) - Number(x.featured)
          )
      }
    })
  const filterNames: Record<string, string> = {
    q: '',
    category: '',
    mode: '',
    min: 'Min $',
    max: 'Max $',
    rating: 'Rating ≥ ',
    distance: 'Miles ≤ ',
    spec: '',
    instant: 'Instant book',
    unavailable: 'Include unavailable',
  }
  const active = Object.keys(filterNames).filter((k) => get(k))
  function clear() {
    const next = new URLSearchParams(p)
    Object.keys(filterNames).forEach((k) => next.delete(k))
    set(next)
  }
  const map = get('view') !== 'list'
  return (
    <>
      <div className="st-desktop">
        <SearchBar key={p.toString()} />
      </div>
      <button className="st-search-mobile" onClick={() => setEdit(true)}>
        <Search size={19} />
        <span>
          <b>
            {q || get('category') || 'All equipment'} · {area}
          </b>
          <small>{range(v)} CT</small>
        </span>
        <ChevronDown size={16} />
      </button>
      {edit && (
        <Modal title="Edit search" close={() => setEdit(false)}>
          <SearchBar close={() => setEdit(false)} />
        </Modal>
      )}
      <div className="st-row st-toolbar">
        <h1>
          {availability.data ? rows.length + ' equipment ' : 'Equipment '}
          {rows.length === 1 ? 'rental' : 'rentals'}
        </h1>
        <div>
          <button className="btn" onClick={() => show(true)}>
            <SlidersHorizontal size={17} />
            Filters{active.length ? ' · ' + active.length : ''}
          </button>
          <Controls.Select
            className="btn"
            aria-label="Sort by"
            value={get('sort')}
            onChange={(e) => update('sort', e.target.value)}
          >
            <option value="">Relevance</option>
            <option value="price">Lowest price</option>
            <option value="proximity">Nearest</option>
            <option value="rating">Top rated</option>
          </Controls.Select>
          <button className="btn st-desktop" onClick={() => update('view', map ? 'list' : '')}>
            {map ? (
              <>
                <List size={17} /> Full list
              </>
            ) : (
              <>
                <MapIcon size={17} /> Map
              </>
            )}
          </button>
          <button className="btn st-mobile" onClick={() => setMap(!mobileMap)}>
            {mobileMap ? (
              <>
                <List size={17} /> List
              </>
            ) : (
              <>
                <MapIcon size={17} /> Map
              </>
            )}
          </button>
        </div>
      </div>
      {active.length > 0 && (
        <div className="st-chips">
          {active.map((k) => (
            <button key={k} className="st-chip" onClick={() => update(k, '')}>
              {filterNames[k]}
              {k === 'instant' || k === 'unavailable' ? '' : get(k)}
              <X size={14} />
            </button>
          ))}
          <button className="st-link" onClick={clear}>
            Clear all
          </button>
        </div>
      )}
      {filters && (
        <Modal title="Filter equipment" close={() => show(false)}>
          <div className="rc-filter">
            <label className="field">
              Category
              <Controls.Select
                aria-label="Category"
                value={get('category')}
                onChange={(e) => update('category', e.target.value)}
              >
                <option value="">All categories</option>
                {s.categories.map((n: string) => (
                  <option key={n}>{n}</option>
                ))}
              </Controls.Select>
            </label>
            <div className="st-split">
              {['min', 'max'].map((k) => (
                <label className="field" key={k}>
                  {k === 'min' ? 'Minimum' : 'Maximum'} daily rate ($)
                  <input
                    type="number"
                    min="0"
                    placeholder="Any"
                    value={get(k)}
                    onChange={(e) => update(k, e.target.value)}
                  />
                </label>
              ))}
            </div>
            <label className="field">
              Specification or capacity
              <input
                placeholder="e.g. 1.8 ton, 20 ft"
                value={get('spec')}
                onChange={(e) => update('spec', e.target.value)}
              />
            </label>
            <div className="st-split">
              <label className="field">
                Distance
                <Controls.Select
                  aria-label="Distance"
                  value={get('distance')}
                  onChange={(e) => update('distance', e.target.value)}
                >
                  <option value="">Any distance</option>
                  {[5, 10, 20, 30, 50].map((n) => (
                    <option value={n} key={n}>
                      Within {n} mi
                    </option>
                  ))}
                </Controls.Select>
              </label>
              <label className="field">
                Rating
                <Controls.Select
                  aria-label="Rating"
                  value={get('rating')}
                  onChange={(e) => update('rating', e.target.value)}
                >
                  <option value="">All reviews</option>
                  {[3, 4, 4.5, 5].map((n) => (
                    <option value={n} key={n}>
                      {n}+ stars
                    </option>
                  ))}
                </Controls.Select>
              </label>
            </div>
            <label className="field">
              Fulfillment
              <Controls.Select
                aria-label="Fulfillment"
                value={mode}
                onChange={(e) => update('mode', e.target.value)}
              >
                <option value="">Any method</option>
                <option value="delivery">Delivery & collection</option>
                <option value="pickup">Branch pickup</option>
              </Controls.Select>
            </label>
            {['instant', 'unavailable'].map((k) => (
              <label className="st-check" key={k}>
                <input
                  type="checkbox"
                  checked={!!get(k)}
                  onChange={(e) => update(k, e.target.checked ? '1' : '')}
                />
                {filterNames[k]}
              </label>
            ))}
            <div className="st-row">
              <button className="st-link" onClick={clear}>
                Clear all
              </button>
              <button className="btn solid" onClick={() => show(false)}>
                Show {rows.length} results
              </button>
            </div>
          </div>
        </Modal>
      )}
      <QueryState q={availability} />
      {availability.data && !rows.length && (
        <Empty
          title="No matching equipment"
          body={
            Object.values(a).every((x: any) => !x.available)
              ? (Object.values(a)[0] as any)?.error || 'Try other dates.'
              : 'Try a wider area, different dates or fewer filters.'
          }
          link="/search"
          label="Reset search"
        />
      )}
      {!!rows.length && (
        <div className={`st-results ${map ? 'st-map-mode' : ''} ${mobileMap ? 'st-show-map' : ''}`}>
          <div className="st-grid">
            {rows.map((l) => (
              <Card
                key={l.id}
                l={l}
                c={c}
                a={a[l.id]}
                v={v}
                hover={setHover}
                active={map && hover === l.id}
                choose={
                  map
                    ? () => {
                        setHover(l.id)
                        setMap(true)
                        if (window.innerWidth < 901) window.scrollTo({ top: 0 })
                      }
                    : undefined
                }
              />
            ))}
          </div>
          {(map || mobileMap) && <AreaMap list={rows} v={v} hot={hover} setHot={setHover} a={a} />}
        </div>
      )}
      <CompareBar v={v} c={c} />
    </>
  )
}

function Gallery({ l }: { l: any }) {
  const [i, set] = useState(0),
    [large, expand] = useState(false)
  const views = l.images?.length
    ? l.images.map((_: string, k: number) => 'Image ' + (k + 1))
    : ['Overview', 'Detail', 'Controls']
  function content() {
    return (
      <>
        <div className={'st-gallery st-view-' + (l.images?.length ? 0 : i)}>
          <Photo l={l} view={i} />
          <Favorite l={l} />
          {!large && (
            <button aria-label="Expand gallery" className="icon-btn small" onClick={() => expand(true)}>
              <Expand size={17} />
            </button>
          )}
        </div>
        <div className="st-thumbs">
          {views.map((label: string, k: number) => (
            <button
              key={label}
              aria-label={label}
              className={'st-view-' + (l.images?.length ? 0 : k)}
              aria-pressed={k === i}
              onClick={() => set(k)}
            >
              <span className="rc-thumb">
                <Photo l={l} view={k} />
              </span>
            </button>
          ))}
          <small>
            {i + 1} / {views.length} · {views[i]}
          </small>
        </div>
      </>
    )
  }
  return (
    <div>
      {content()}
      {large && (
        <Modal title={l.title} wide close={() => expand(false)}>
          {content()}
        </Modal>
      )}
    </div>
  )
}
function DateTile({ l, step, v, select }: any) {
  const d = { start: iso(local(v.start).plus({ days: step })), end: iso(local(v.end).plus({ days: step })) }
  const a = useRead('/availability', { ...d, mode: v.mode, address: v.address })
  const n = a.data?.[l.id]?.available
  return (
    <button
      aria-pressed={step === 0}
      onClick={() => select(d)}
      data-rc-tip={a.data?.[l.id]?.error || range(d)}
    >
      {date(d.start, 'ccc')}
      <strong>{date(d.start, 'd')}</strong>
      <span>{n === undefined ? '…' : n ? n + ' left' : 'Full'}</span>
    </button>
  )
}
function Reviews({ rows }: { rows: any[] }) {
  return rows.length ? (
    <div className="st-stack">
      {rows.map((r: any) => (
        <article key={r.id} className="st-review">
          <div className="st-row">
            <b>{r.name}</b>
            <span className="st-mini">
              <Star size={14} fill="#f5a33a" />
              {r.rating} · {date(r.at, 'MMM d, yyyy')}
            </span>
          </div>
          <p>{r.text}</p>
          {r.reply && <blockquote>Vendor response · {r.reply}</blockquote>}
        </article>
      ))}
    </div>
  ) : (
    <p>No reviews yet.</p>
  )
}
function Detail({ l }: { l: any }) {
  const { s } = useApp(),
    [p] = useSearchParams(),
    c = useCompare(),
    vendor = find(s.vendors, l.vendorId),
    branch = find(s.branches, l.branchId)
  const basket = s.cart.find((b: any) => b.vendorId === l.vendorId),
    item = basket?.items.find((i: any) => i.listingId === l.id)
  const [v, set] = useState<any>({
    vendorId: l.vendorId,
    items: [item || { listingId: l.id, qty: 1, addons: [] }],
    ...when(s, p),
    mode: l.delivery && p.get('mode') !== 'pickup' ? 'delivery' : l.pickup ? 'pickup' : 'delivery',
    address: p.get('site') || basket?.address || s.me?.addresses?.[0] || demoAddress,
    notes: basket?.notes || '',
  })
  const [transition, suspend] = useState(false)
  const q = useRead('/quote', v, !transition),
    window = { start: v.start, end: v.end },
    av = useRead('/availability', window)
  const [offset, page] = useState(0)
  const others = catalog(s)
    .filter((x) => x.id !== l.id && x.category === l.category && av.data?.[x.id]?.available)
    .slice(0, 3)
  const nav = useNavigate()
  return (
    <>
      <div className="st-crumb">
        <Link to={'/search' + params(window)}>Equipment</Link>
        <ChevronRight size={14} />
        <Link to={'/search' + params({ ...window, category: l.category })}>{l.category}</Link>
        <ChevronRight size={14} />
        {l.model}
      </div>
      <div className="st-detail">
        <div className="st-main">
          <Gallery l={l} />
          <div className="st-product">
            <div className="st-row">
              <h1>{l.title}</h1>
              <Rating listingId={l.id} />
            </div>
            <div className="st-mini">
              <span>{l.model}</span> ·{' '}
              <Link className="st-link" to={'/vendor/' + vendor.id}>
                {vendor.name}
              </Link>{' '}
              · {branch.name}
            </div>
            <p>{l.description}</p>
          </div>
          <div className="st-features">
            {Object.entries({
              Capacity: l.capacity,
              ...l.specs,
              'Minimum hire': l.minHours + ' hr',
              'Lead time': l.lead + ' hr',
            }).map(([k, val]) => (
              <div key={k}>
                <small>{k}</small>
                <b>{String(val)}</b>
              </div>
            ))}
          </div>
        </div>
        <aside className="st-book panel" id="reserve">
          <div className="st-row">
            <div>
              <strong>{short(l.daily)}</strong> / day
            </div>
            <span className="st-badge">{l.instant ? 'Instant book' : 'Approval required'}</span>
          </div>
          <p>
            {short(l.hourly)} / hour · {short(l.weekly)} / week
          </p>
          <Dates value={v} min={s.now} set={(d) => set({ ...v, ...d })} />
          <div className="st-row st-muted">
            <small>Austin time (CT)</small>
            <small>
              {q.data?.lines?.[0]?.available != null ? q.data.lines[0].available + ' available' : ''}
            </small>
          </div>
          <div className="st-compact-qty">
            <Quantity item={v.items[0]} listing={l} change={(item) => set({ ...v, items: [item] })} />
          </div>
          <Fulfillment value={v} set={set} listings={[l]} />
          <QueryState q={q} />
          {q.data && <Quote q={q.data} />}
          <Reserve basket={v} q={q.data} transition={suspend} add />
          <small>Checkout holds your machine for 10 minutes.</small>
        </aside>
        <div className="st-sub">
          <div className="st-row st-section">
            <h2>{date(iso(local(v.start).plus({ days: offset })), 'MMMM yyyy')}</h2>
            <div className="st-mini">
              <button aria-label="Previous week" className="icon-btn small" onClick={() => page(offset - 7)}>
                <ChevronLeft size={18} />
              </button>
              <button aria-label="Next week" className="icon-btn small" onClick={() => page(offset + 7)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <p>Available machines for the same duration, by start date.</p>
          <div className="st-days">
            {Array.from({ length: 7 }, (_, i) => (
              <DateTile
                l={l}
                key={i}
                step={offset + i}
                v={v}
                select={(d: Interval) => {
                  set({ ...v, ...d })
                  page(0)
                }}
              />
            ))}
          </div>
          <Section title="Pickup & delivery" />
          <b>{branch.name}</b>
          <p>
            {branch.address} · {hours(branch.open)} – {hours(branch.close)} CT
          </p>
          {l.delivery && (
            <p>
              Delivery within {vendor.radius} miles · {short(vendor.delivery)} each way.
            </p>
          )}
          <div className="st-chips">
            <button
              className="btn"
              onClick={() =>
                nav(
                  s.me
                    ? '/messages?listingId=' + l.id
                    : '/login?next=' + encodeURIComponent('/messages?listingId=' + l.id),
                )
              }
            >
              <MessageSquare size={17} /> Ask vendor
            </button>
            <button className="btn" onClick={() => c.toggle(l.id)}>
              {c.ids.includes(l.id) ? 'Remove from comparison' : 'Add to comparison'}
            </button>
          </div>
          {!!c.ids.length && (
            <Link className="st-link" to={'/compare' + params(window)}>
              Compare choices ({c.ids.length}) <ArrowRight size={16} />
            </Link>
          )}
          <Section title="Rental terms" />
          <p>
            {l.rules} {vendor.terms}
          </p>
          <Section title="Renter reviews" />
          <Reviews rows={s.reviews.filter((r: any) => !r.hidden && r.listingId === l.id)} />
        </div>
      </div>
      {others.length > 0 && (
        <>
          <Section title="Similar equipment" to={'/search' + params({ ...window, category: l.category })} />
          <div className="st-grid">
            {others.map((x) => (
              <Card key={x.id} l={x} v={window} c={c} a={av.data[x.id]} />
            ))}
          </div>
        </>
      )}

      <div className="st-dock">
        <div>
          <b>{q.data ? money(q.data.total) : short(l.daily) + ' / day'}</b>
          <small>{q.data ? 'Rental total' : 'Check availability'}</small>
        </div>
        <button className="btn primary" onClick={() => document.getElementById('reserve')?.scrollIntoView()}>
          Review dates & price
        </button>
      </div>
    </>
  )
}
function Missing() {
  return (
    <Empty
      title="This page is unavailable"
      body="The record may be private, no longer listed or outside your current account."
      link="/search"
      label="Browse equipment"
    />
  )
}
function Listing() {
  const { s } = useApp(),
    { slug } = useParams(),
    l = catalog(s).find((l) => l.slug === slug)
  return l ? <Detail l={l} key={l.id} /> : <Missing />
}
function Collection({ favorites = false }: { favorites?: boolean }) {
  const { s } = useApp(),
    { id } = useParams(),
    [p] = useSearchParams(),
    c = useCompare()
  const vendor = find(s.vendors, id || ''),
    v = when(s, p),
    a = useRead('/availability', v)
  const rows = catalog(s).filter((l) => (favorites ? s.favorites.includes(l.id) : l.vendorId === id))
  if (!favorites && vendor?.status !== 'approved') return <Missing />
  return (
    <>
      {favorites ? (
        <h1>Saved equipment</h1>
      ) : (
        <>
          <div className="panel st-stack">
            <div className="st-row">
              <h1>{vendor.name}</h1>
              <Rating vendorId={vendor.id} />
            </div>
            <p>{vendor.description}</p>
            <p className="st-mini">
              <Truck size={18} /> {vendor.radius} mi delivery radius · {short(vendor.delivery)} each way
            </p>
            {s.branches
              .filter((b: any) => b.vendorId === id)
              .map((b: any) => (
                <div key={b.id}>
                  <b>{b.name}</b>
                  <p>
                    {b.address} · {hours(b.open)} – {hours(b.close)} CT
                  </p>
                </div>
              ))}
            <small>{vendor.terms}</small>
          </div>
          <Section title="Equipment" />
        </>
      )}
      <QueryState q={a} />
      {rows.length ? (
        <div className="st-grid">
          {rows.map((l) => (
            <Card key={l.id} l={l} v={v} a={a.data?.[l.id]} c={c} />
          ))}
        </div>
      ) : (
        <Empty
          title={favorites ? 'No saved equipment' : 'No active listings'}
          body={favorites ? 'Use the heart on any machine to save it here.' : 'Please check again later.'}
          link="/search"
          label="Browse equipment"
        />
      )}
      {!favorites && (
        <>
          <Section title="Vendor reviews" />
          <Reviews rows={s.reviews.filter((r: any) => !r.hidden && r.vendorId === id)} />
        </>
      )}
      <CompareBar c={c} v={v} />
    </>
  )
}
function Compare() {
  const { s } = useApp(),
    c = useCompare(),
    [p, set] = useSearchParams(),
    v = when(s, p)
  const rows = catalog(s).filter((l) => c.ids.includes(l.id))
  const av = useRead('/availability', v),
    trips = useRead('/availability', { ...v, mode: 'delivery', address: demoAddress })
  const row = (name: string, render: (l: any, b: any, u: any) => ReactNode) => (
    <tr>
      <th>{name}</th>
      {rows.map((l) => (
        <td key={l.id}>{render(l, find(s.vendors, l.vendorId), av.data?.[l.id] || {})}</td>
      ))}
    </tr>
  )
  return (
    <>
      <div className="st-row">
        <h1>Compare equipment</h1>
        <Link className="btn" to={'/search' + params(v)}>
          Browse more
        </Link>
      </div>
      <div className="st-windows">
        <Dates min={s.now} value={v} set={(d) => set({ ...d })} />
      </div>
      {!rows.length ? (
        <Empty
          title="No machines selected"
          body="Select Compare on up to three equipment cards."
          link="/search"
          label="Find equipment"
        />
      ) : (
        <>
          <QueryState q={av} />
          <div className="st-scroll">
            <table className="st-table">
              <tbody>
                {row('Machine', (l) => (
                  <div className="st-stack">
                    <Photo l={l} />
                    <b>{l.title}</b>
                    <button className="st-link" onClick={() => c.toggle(l.id)}>
                      <X size={15} />
                      Remove
                    </button>
                  </div>
                ))}
                {row('Vendor', (l, b) => (
                  <Link to={'/vendor/' + b.id} className="st-link">
                    {b.name}
                  </Link>
                ))}
                {row('Availability', (_, __, u) => (u.available ? u.available + ' available' : u.error))}
                {row('Equipment rental', (l, b, u) => (u.available ? <b>{money(u.price)}</b> : '—'))}
                {row('Additional fees', (l) => money(l.extra))}
                {row('Deposit hold', (l) => money(l.deposit))}
                {row('Round-trip delivery', (l, b) =>
                  trips.data?.[l.id]?.available ? money(2 * b.delivery) : 'Unavailable',
                )}
                {row('Pickup', (l) => (l.pickup ? 'Free' : 'Unavailable'))}
                {row('Specs', (l) => (
                  <>
                    {l.capacity}
                    {Object.entries(l.specs).map(([k, v]) => (
                      <p key={k}>
                        {k} · {String(v)}
                      </p>
                    ))}
                  </>
                ))}
                {row('Terms', (l, b) => (
                  <>
                    {l.rules} {b.terms}
                  </>
                ))}
                {row('Booking', (l) => (
                  <Link className="btn primary" to={'/equipment/' + l.slug + params(v)}>
                    View equipment
                  </Link>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
export default function Store() {
  const { pathname } = useLocation()
  return (
    <main className="st-wrap" key={pathname}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<SearchResults />} />
        <Route path="/equipment" element={<SearchResults />} />
        <Route path="/equipment/:slug" element={<Listing />} />
        <Route path="/vendor/:id" element={<Collection />} />
        <Route path="/favorites" element={<Collection favorites />} />
        <Route path="/compare" element={<Compare />} />
        <Route path="/cart" element={<Basket />} />
        <Route path="/checkout/:id" element={<Checkout />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/bookings/:id" element={<Booking />} />
        <Route path="*" element={<Missing />} />
      </Routes>
    </main>
  )
}
