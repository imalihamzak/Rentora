import * as Controls from './controls.js'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Briefcase,
  ChevronDown,
  Clock3,
  HardHat,
  Headphones,
  Link2,
  Mail,
  MoreHorizontal,
  PanelTopClose,
  Play,
  RefreshCcw,
  ShieldCheck,
  Truck,
  User,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { destination, localDate, roleNames, safeLocalPath, useApp } from './api'
import { CopyButton, Modal, Notice, Spinner, useJob } from './ui'
import { Equipment } from './Equipment'

const profiles: [string, LucideIcon, string][] = [
  ['jamie@rentora.test', User, 'Find a machine, book delivery and track your hire.'],
  ['owner@canyon.test', Briefcase, 'Set rates, review earnings and release payouts.'],
  ['fleet@canyon.test', HardHat, 'Schedule the fleet, dispatch and inspect returns.'],
  ['driver@canyon.test', Truck, 'Complete deliveries and collect equipment.'],
  ['support@rentora.test', Headphones, 'Review evidence and help resolve claims.'],
  ['admin@rentora.test', ShieldCheck, 'Approve suppliers, manage disputes and audit payments.'],
]
const roleEmails: Record<string, string> = {
  renter: profiles[0][0],
  owner: profiles[1][0],
  fleet: profiles[2][0],
  driver: profiles[3][0],
  support: profiles[4][0],
  admin: profiles[5][0],
}
const clocks = [
  ['delivery', 'Delivery window'],
  ['collection', 'Collection window'],
  ['inspection', 'Return inspection'],
  ['payout', 'Payout eligibility'],
]
const tourSearch = '/search?q=mini%20excavator'

function useDemo() {
  const { s, act } = useApp(),
    navigate = useNavigate(),
    { run, pending, error } = useJob()
  const [params] = useSearchParams()
  const change = (email: string, to?: string, enable = false) =>
    run(async () => {
      const user = s.accounts.find((a: any) => a.email === email)
      if (!user) throw new Error('This account is unavailable in this demo.')
      if (enable) await act('tour', { active: true })
      const home = destination(user)
      const target = to || (user.role === 'renter' ? safeLocalPath(params.get('next'), home) : home)
      if (email !== s.me?.email) await act('switch', { email }, target)
      else navigate(target)
    })
  const start = () =>
    change(roleEmails.renter, s.tourBookingId ? '/bookings/' + s.tourBookingId : tourSearch, true)
  return { change, start, pending, error }
}

function Roles({ compact = false, close }: { compact?: boolean; close?: () => void }) {
  const { s } = useApp(),
    { change, pending, error } = useDemo()
  const other = s.accounts.filter((a: any) => !profiles.some(([email]) => email === a.email))
  function card(email: string, Icon: LucideIcon, copy?: string) {
    const user = s.accounts.find((a: any) => a.email === email)
    if (!user) return null
    return (
      <button
        type="button"
        key={email}
        className="rt-role"
        disabled={pending || user.active === false}
        onClick={async () => {
          await change(email)
          close?.()
        }}
      >
        <span className="rt-box-icon">
          <Icon size={21} />
        </span>
        <span>
          <strong>
            {roleNames[user.role]}
            {email === s.me?.email ? ' · You' : ''}
          </strong>
          <span className="rt-email">{email}</span>
          {!compact && copy && <span className="rt-role-copy">{copy}</span>}
        </span>
        <ArrowRight size={18} />
      </button>
    )
  }
  return (
    <>
      {error && <Notice error>{error}</Notice>}
      <div className={`rt-roles${compact ? ' rt-compact' : ''}`}>
        {profiles.map(([email, Icon, copy]) => card(email, Icon, copy))}
      </div>
      {other.length > 0 && (
        <details className="rt-details">
          <summary>Other companies and accounts ({other.length})</summary>
          <div className="rt-roles rt-compact">{other.map((a: any) => card(a.email, User))}</div>
        </details>
      )}
    </>
  )
}
type Tool = 'switch' | 'time' | 'tools' | 'invite' | 'reset' | ''
function Tools({ tool, setTool }: { tool: Tool; setTool: (v: Tool) => void }) {
  const { s, act, toast } = useApp()
  const navigate = useNavigate()
  const { run, pending, error } = useJob()
  const [email, setEmail] = useState(roleEmails.driver)
  const [link, setLink] = useState('')
  const [id, setId] = useState(s.tourBookingId || '')
  const close = () => setTool('')
  const available = s.bookings
    .filter((b: any) => !['cancelled', 'rejected', 'expired', 'no_show', 'failed'].includes(b.status))
    .sort((a: any, b: any) => b.createdAt.localeCompare(a.createdAt))
  const clock = (to: string) =>
    run(async () => {
      await act('clock', { id: id || undefined, to })
      close()
      toast('Sandbox clock advanced.')
    })
  const titles = {
    switch: 'View as',
    time: 'Demo clock',
    tools: 'Demo tools',
    invite: 'Invite another browser',
    reset: 'Reset this demo?',
  }
  if (!tool) return null
  return (
    <Modal title={titles[tool]} close={close} wide={tool === 'switch'}>
      {error && <Notice error>{error}</Notice>}
      {tool === 'switch' && (
        <>
          <p className="rt-subtle">
            Sign into a sample account in the same workspace. Your bookings and demo clock stay in place.
          </p>
          <Roles compact close={close} />
          <Link className="rt-link" to="/demo" onClick={close}>
            All demo options <ArrowRight size={16} />
          </Link>
        </>
      )}
      {tool === 'time' && (
        <>
          <div className="rt-time">
            <Clock3 size={20} /> {localDate(s.now, true)}
          </div>
          <p className="rt-subtle">
            Advance time for everyone in this sandbox. Holds and approvals may expire. Reset the demo to start
            over.
          </p>
          <label className="field">
            Rental reference
            <Controls.Select aria-label="Rental reference" value={id} onChange={(e) => setId(e.target.value)}>
              <option value="">Select a rental</option>
              {id && !available.some((b: any) => b.id === id) && <option value={id}>{id}</option>}
              {available.map((b: any) => (
                <option value={b.id} key={b.id}>
                  {b.id} · {b.items[0]?.title} · {b.status.replace('_', ' ')}
                </option>
              ))}
            </Controls.Select>
          </label>
          <div className="rt-clock-grid">
            {clocks.map(([to, label]) => (
              <button className="btn" key={to} disabled={pending || !id} onClick={() => clock(to)}>
                {label}
              </button>
            ))}
            <button className="btn solid" disabled={pending} onClick={() => clock('hour')}>
              +1 hour
            </button>
            <button className="btn solid" disabled={pending} onClick={() => clock('day')}>
              +1 day
            </button>
          </div>
          {!id && <small className="rt-subtle">Choose a rental to jump to a specific stage.</small>}
        </>
      )}
      {tool === 'tools' && (
        <div className="rt-tool-list">
          <Link to="/demo" onClick={close}>
            <Play size={18} />
            Tour & sample accounts
          </Link>
          <button onClick={() => setTool('time')}>
            <Clock3 size={18} />
            Advance demo clock
          </button>
          <Link to="/inbox" onClick={close}>
            <Mail size={18} />
            Local email & SMS inbox
          </Link>
          <button onClick={() => setTool('invite')}>
            <Link2 size={18} />
            Invite a second browser
          </button>
          <button onClick={() => setTool('reset')}>
            <RefreshCcw size={18} />
            Reset this demo
          </button>
        </div>
      )}
      {tool === 'invite' && (
        <>
          <p className="rt-subtle">
            Open a short-lived, single-use invitation in another browser. Both browsers will see the same
            sample data, with separate sessions.
          </p>
          <label className="field">
            Open as
            <Controls.Select
              aria-label="Open as"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setLink('')
              }}
            >
              {s.accounts.map((a: any) => (
                <option key={a.email} value={a.email}>
                  {roleNames[a.role]} · {a.email}
                </option>
              ))}
            </Controls.Select>
          </label>
          {!link ? (
            <button
              className="btn solid"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const response = await act('invite', { email })
                  const url = new URL(response.url, location.origin)
                  if (url.origin !== location.origin)
                    throw new Error('Check the app origin before creating an invite.')
                  setLink(url.href)
                })
              }
            >
              Create invitation
            </button>
          ) : (
            <>
              <input
                className="rt-input"
                value={link}
                readOnly
                aria-label="Invitation link"
                onFocus={(e) => e.target.select()}
              />
              <CopyButton text={link} />
            </>
          )}
        </>
      )}
      {tool === 'reset' && (
        <>
          <p>
            All changes to this sample workspace, including new bookings and uploaded files, will be lost.
            Other browsers using this invitation will be signed out.
          </p>
          <div className="rt-row rt-end">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn danger"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  await act('reset', { confirm: true })
                  close()
                  navigate('/demo', { replace: true })
                  toast('A fresh demo is ready.')
                })
              }
            >
              {pending ? <Spinner /> : <RefreshCcw size={16} />}Reset demo
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
export function DemoBar() {
  const { s } = useApp()
  const [tool, setTool] = useState<Tool>('')
  const { start, pending } = useDemo()
  return (
    <div className="rt-banner">
      <div className="rt-banner-inner">
        <Link className="rt-demo-label" to="/demo">
          <span className="rt-online" />
          <b>Interactive demo</b>
          <span> · Sample inventory · No real charges</span>
        </Link>
        <div className="rt-demo-actions">
          {!s.tour && (
            <button className="rt-start" disabled={pending} onClick={start}>
              <Play size={13} fill="currentColor" />
              Try a rental
            </button>
          )}
          <button className="rt-clock" onClick={() => setTool('time')} aria-label="Demo clock">
            <Clock3 size={14} />
            <span>{localDate(s.now)} CT</span>
          </button>
          <button onClick={() => setTool('switch')} className="rt-switch">
            <Users size={14} />
            View as{s.me && <span> · {roleNames[s.me.role]}</span>}
            <ChevronDown size={14} />
          </button>
          <button
            onClick={() => setTool('tools')}
            aria-label="Demo tools"
            data-rc-tip="Invite, reset or open local inbox"
          >
            <MoreHorizontal size={19} />
          </button>
        </div>
      </div>
      {tool && <Tools key={tool} tool={tool} setTool={setTool} />}
    </div>
  )
}
export function Demo() {
  const { s } = useApp(),
    { start, pending, error } = useDemo()
  const [tool, setTool] = useState<Tool>('')
  const featured = s.listings.find((l: any) => l.id === 'mini-excavator')
  return (
    <main className="rt-wrap rt-demo-page">
      <div className="rt-walkthrough">
        <div>
          <span className="rt-kicker">Interactive demo / Austin, TX</span>
          <h1>Take a rental from quote to return.</h1>
          <p>
            Book a mini excavator, dispatch it, then release the deposit. Switch roles to follow the same hire
            at every step.
          </p>
          <div className="rt-row">
            <button className="btn primary" onClick={start} disabled={pending}>
              {pending ? <Spinner /> : <Play size={16} fill="currentColor" />}
              {s.tourBookingId || s.tour ? 'Resume tour' : 'Try a rental'}
            </button>
            <Link className="btn" to="/">
              Explore freely
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        {featured && <Equipment listing={featured} className="rt-demo-art" />}
      </div>
      {error && <Notice error>{error}</Notice>}
      <div className="rt-section-head">
        <div>
          <h2>Choose a role</h2>
          <p>One click signs you into a sample account. No charges or external messages.</p>
        </div>
        <Link to="/login" className="rt-link">
          Manual sign in <ArrowRight size={16} />
        </Link>
      </div>
      <Roles />
      <div className="rt-box">
        <h3>Demo controls</h3>
        <p className="rt-subtle">
          Your workspace is isolated. Manual login for these accounts uses the local password{' '}
          <code>Rentora-Demo-2026!</code>
        </p>
        <div className="rt-row">
          <button className="btn" onClick={() => setTool('time')}>
            <Clock3 size={16} />
            {localDate(s.now, true)}
          </button>
          <button className="btn" onClick={() => setTool('invite')}>
            <Link2 size={16} />
            Invite a second browser
          </button>
          <Link to="/inbox" className="btn">
            <Mail size={16} />
            Local inbox
          </Link>
          <button className="btn" onClick={() => setTool('reset')}>
            <RefreshCcw size={16} />
            Reset demo
          </button>
        </div>
      </div>
      {tool && <Tools key={tool} tool={tool} setTool={setTool} />}
    </main>
  )
}

export function Guide() {
  const { s, act } = useApp(),
    { pending, change } = useDemo(),
    { pathname } = useLocation()
  const [collapsed, collapse] = useState(false)
  const id = s.tourBookingId || s.tourStatus?.id
  const booking = s.bookings.find((b: any) => b.id === id)
  const b = { ...s.tourStatus, ...booking }
  const renter = '/bookings/' + id,
    ops = '/ops/bookings/' + id
  let role = 'renter',
    to = tourSearch,
    action = 'Search',
    step = 1,
    text = 'Compare mini excavators. Choose Canyon’s 1.8-ton machine.'
  let clock = '',
    altCode = false
  if (!id) {
    if (pathname === '/search' || pathname === '/compare') {
      action = 'Open Canyon'
      to = '/equipment/mini-excavator'
    } else if (pathname === '/equipment/mini-excavator' || pathname === '/cart') {
      step = 2
      text =
        'Select delivery and collection. Check the $440 rental and separate $300 hold, then start checkout.'
      action = 'See listing'
      to = '/equipment/mini-excavator'
    }
  } else {
    switch (b.status) {
      case 'hold':
        step = 3
        text = 'Agree to the rental terms and choose a successful sample payment.'
        action = 'Checkout'
        to = '/checkout/' + id
        break
      case 'pending':
      case 'confirmed':
        step = 4
        role = 'fleet'
        text = 'Confirm the serial and readings. Add sample inspection photos and mark the unit ready.'
        action = 'Prepare unit'
        to = ops
        break
      case 'ready':
      case 'en_route':
      case 'arrived':
        step = 5
        to = ops
        if (!b.driverId) {
          role = 'fleet'
          text = 'Assign the Canyon driver to the delivery.'
          action = 'Assign driver'
        } else if (new Date(s.now) < new Date(s.start)) {
          role = 'driver'
          text = 'Advance to the delivery window to refresh the renter’s handover code.'
          action = 'Advance to delivery'
          clock = 'delivery'
        } else {
          role = 'driver'
          action = 'Open stop'
          text =
            b.status === 'arrived'
              ? 'Copy the code as Jamie, switch back to the driver and attach delivery proof.'
              : 'Accept the stop, start the route and mark arrival at the site.'
          altCode = b.status === 'arrived'
        }
        break
      case 'delivered':
        step = 5
        to = renter
        action = 'Acknowledge'
        text = 'As Jamie, confirm receipt of the machine to start the hire.'
        break
      case 'active':
      case 'collecting':
        step = 6
        role = 'driver'
        to = ops
        action = 'Collect unit'
        text = 'Start collection, record condition and attach proof of return.'
        if (new Date(s.now) < new Date(s.end)) {
          clock = 'collection'
          action = 'Advance to collection'
          text = 'Jump to the return window, then switch to the driver.'
        }
        break
      case 'collected':
        step = 6
        role = 'fleet'
        to = ops
        action = 'Inspect return'
        text = 'Compare the return to departure, select a clean condition and close inspection.'
        break
      case 'completed':
        step = 7
        if (b.payout !== 'paid') {
          role = 'owner'
          to = ops
          action = 'View earnings'
          text = 'Check $404 net after the $36 fee. Run the simulated vendor payout.'
          if (b.payout === 'pending') {
            clock = 'payout'
            action = 'Advance to payout'
          }
        } else {
          to = renter
          action = 'View receipt'
          text = 'Open the receipt, confirm the deposit release and review the hire.'
          if (b.reviewed || s.reviews.some((r: any) => r.bookingId === id)) {
            step = 8
            const damage = s.disputes.find((d: any) => d.bookingId === s.damageId)
            const casePath = '/ops/disputes/' + s.damageId
            if (!damage) {
              role = 'fleet'
              to = s.damageId ? '/ops/bookings/' + s.damageId : '/ops/inspections'
              action = 'Damage case'
              text =
                'Clean hire complete. Inspect the separate damaged return and submit the $120 cracked-panel claim.'
            } else if (damage.status === 'open') {
              role = 'renter'
              to = '/bookings/' + s.damageId
              action = 'Challenge claim'
              text = 'Review the damage photos as Jamie. Add your response and challenge the proposed charge.'
            } else if (damage.status === 'challenged') {
              role = 'support'
              to = casePath
              action = 'Review evidence'
              text = 'As support, compare the evidence and recommend a $75 adjustment with a reason.'
            } else if (damage.status === 'escalated') {
              role = 'admin'
              to = casePath
              action = 'Resolve claim'
              text = 'Approve $75 as administrator. Check the $225 release and $479 vendor entitlement.'
            } else {
              role = 'renter'
              to = '/bookings/' + s.damageId
              action = 'Final receipt'
              text =
                'Tour complete. Check the adjustment alongside the original receipt, then exit the tour to explore.'
            }
          }
        }
        break
      case 'disputed':
        step = 8
        role = 'support'
        to = '/ops/disputes'
        action = 'View case'
        text = 'Review the evidence and recommend a decision for the administrator.'
        break
      default:
        to = '/demo'
        action = 'Demo options'
        text = 'Open demo options to inspect the workspace or reset and replay the rental.'
    }
  }
  const driver = s.accounts.find((a: any) => a.id === b.driverId)
  const email = role === 'driver' && driver ? driver.email : roleEmails[role]
  const open = () => change(email, to)
  const exit = () => act('tour', { active: false }).catch(() => {})
  return (
    <section className="rt-guide" aria-label="Rental tour">
      <div>
        <div className="rt-row">
          <button
            className="rt-guide-toggle"
            onClick={() => collapse(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand tour' : 'Minimise tour'}
          >
            {collapsed ? <ChevronDown size={17} /> : <PanelTopClose size={17} />}Tour {step}/8
          </button>
          {id && <span className="rt-guide-ref">{step === 8 && s.damageId ? s.damageId : id}</span>}
        </div>
        {!collapsed && <p>{text}</p>}
        <div className="rt-row">
          {!collapsed && (
            <>
              {altCode && (
                <button
                  className="btn small"
                  disabled={pending}
                  onClick={() => change(roleEmails.renter, renter)}
                >
                  Renter code
                </button>
              )}
              {clock ? (
                <button
                  className="btn small solid"
                  onClick={() => act('clock', { id, to: clock }).catch(() => {})}
                >
                  <Clock3 size={15} />
                  {action}
                </button>
              ) : pathname === to && s.me?.email === email ? (
                <span className="rt-guide-active">{roleNames[role]}</span>
              ) : (
                <button className="btn small solid" disabled={pending} onClick={open}>
                  {action}
                  <ArrowRight size={14} />
                </button>
              )}
            </>
          )}
          <button onClick={exit} className="rt-guide-toggle" aria-label="Exit tour" data-rc-tip="Exit tour">
            <X size={18} />
          </button>
        </div>
      </div>
    </section>
  )
}
