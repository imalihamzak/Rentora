import * as Controls from './controls.js'
import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import {
  BadgeDollarSign,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Cog,
  FileClock,
  Headset,
  LayoutDashboard,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Star,
  Tractor,
  Truck,
  UsersRound,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { destination } from './api'
import {
  cardDate,
  Drawer,
  Empty,
  money,
  ms,
  orderFor,
  Pager,
  Search,
  searchMatches,
  Sheet,
  Status,
  Table,
  titleOf,
  unitIds,
  useOps,
  userRole,
  when,
  words,
} from './OpsKit'
import { BookingDetail, DriverSheet } from './OpsBooking'
import { Schedule, Maintenance } from './OpsSchedule'
import { Listings, Fleet, Company, Users, Platform, Vendors } from './OpsInventory'
import { Audit, Disputes, Reports, Reviews } from './OpsReports'
import './ops.css'

const sections: [string, string, LucideIcon, string][] = [
  ['overview', 'Overview', LayoutDashboard, 'owner fleet admin'],
  ['calendar', 'Calendar', CalendarDays, 'owner fleet'],
  ['bookings', 'Bookings', ClipboardList, 'owner fleet admin support'],
  ['listings', 'Listings', Package, 'owner fleet admin'],
  ['fleet', 'Fleet', Tractor, 'owner fleet'],
  ['deliveries', 'Deliveries', Truck, 'owner fleet driver'],
  ['inspections', 'Inspections', ClipboardCheck, 'owner fleet'],
  ['maintenance', 'Maintenance', Wrench, 'owner fleet'],
  ['disputes', 'Disputes', ShieldCheck, 'owner fleet support admin'],
  ['reviews', 'Reviews', Star, 'owner support admin'],
  ['messages', 'Inbox', MessageSquare, 'owner fleet support admin'],
  ['earnings', 'Earnings', Wallet, 'owner admin'],
  ['vendors', 'Companies', Building2, 'admin'],
  ['team', 'Team', UsersRound, 'owner admin'],
  ['audit', 'Audit log', FileClock, 'admin'],
  ['settings', 'Settings', Cog, 'owner admin'],
]
const special: Record<string, string> = {
  calendar: 'Fleet calendar',
  fleet: 'Fleet inventory',
  inspections: 'Inspections',
  disputes: 'Dispute center',
}
function Bookings({ page }: { page: string }) {
  const { s, me, unit, user } = useOps()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [index, setIndex] = useState(1)
  const finance = ['owner', 'admin'].includes(me.role)
  const records = s.bookings.filter((b: any) =>
    page === 'deliveries'
      ? b.mode === 'delivery'
      : page === 'inspections'
        ? b.before || b.after || ['confirmed', 'collected'].includes(b.status)
        : true,
  )
  const rows = records
    .filter(
      (b: any) =>
        searchMatches(q, b.id, b.renterName, titleOf(b), ...unitIds(b).map((id) => unit(id)?.code)) &&
        (!status ||
          b.status === status ||
          (status === 'unassigned' && !b.driverId && ['ready', 'confirmed'].includes(b.status)) ||
          (status === 'overdue' && b.overdue)),
    )
    .sort((a: any, b: any) => orderFor(s, a) - orderFor(s, b) || ms(b.start) - ms(a.start))
  const extra =
    page === 'deliveries' ? 'Driver' : page === 'inspections' ? 'Inspection' : finance ? 'Rental' : 'Method'
  const statuses = Array.from(new Set<string>(records.map((b: any) => b.status)))
  return (
    <Sheet
      title={rows.length + ' ' + (rows.length === 1 ? 'booking' : 'bookings')}
      actions={
        <div className="op-row">
          <Search
            value={q}
            onChange={(v) => {
              setQ(v)
              setIndex(1)
            }}
            placeholder="Reference or machine"
          />
          <Controls.Select
            aria-label="Booking status"
            className="op-select"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setIndex(1)
            }}
          >
            <option value="">All statuses</option>
            <option value="overdue">Overdue</option>
            {page === 'deliveries' && <option value="unassigned">Unassigned</option>}
            {statuses.map((k) => (
              <option key={k} value={k}>
                {words(k)}
              </option>
            ))}
          </Controls.Select>
        </div>
      }
    >
      <Table labels={['Booking', 'Equipment', 'Window (CT)', extra, 'Status', '']} empty={!rows.length}>
        {rows.slice((index - 1) * 12, index * 12).map((b: any) => (
          <tr key={b.id}>
            <td>
              <Link className="op-link" to={'/ops/bookings/' + b.id}>
                {b.id}
              </Link>
              <small>{b.renterName}</small>
            </td>
            <td>
              {titleOf(b)}
              <small>
                {unitIds(b)
                  .map((a) => unit(a)?.code)
                  .join(', ')}
              </small>
            </td>
            <td>
              {when(b.start)}
              <small>to {when(b.end)}</small>
            </td>
            <td>
              {page === 'deliveries'
                ? user(b.driverId)?.name || 'Unassigned'
                : page === 'inspections'
                  ? b.after
                    ? 'Returned'
                    : b.status === 'collected'
                      ? 'Inspect return'
                      : b.before
                        ? 'Prepared'
                        : 'Prepare'
                  : finance
                    ? money(b.quote?.total)
                    : words(b.mode)}
            </td>
            <td>
              <Status value={b.overdue ? 'overdue' : b.status} />
            </td>
            <td>
              <Link className="op-icon" to={'/ops/bookings/' + b.id} aria-label={'View ' + b.id}>
                <ChevronRight size={16} />
              </Link>
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={index} onChange={setIndex} total={rows.length} />
    </Sheet>
  )
}
export default function Ops() {
  const { s, me, booking } = useOps()
  const { pathname } = useLocation()
  const [, , section, detail] = pathname.split('/')
  const [slim, setSlim] = useState(() => sessionStorage.getItem('rentora:side') === '1')
  const [menu, setMenu] = useState(false)
  if (!me) return <Navigate to="/login" replace />
  const admin = me.role === 'admin',
    driver = me.role === 'driver'
  const items = sections.filter((a) => a[3].split(' ').includes(me.role))
  const current = items.find((a) => a[0] === section)
  if (!current && !(section === 'bookings' && driver && detail))
    return <Navigate to={destination(me)} replace />
  const labels = admin
    ? {
        ...special,
        team: 'User access',
        settings: 'Marketplace settings',
        earnings: 'Settlements',
        listings: 'Listing approvals',
      }
    : special
  const title = driver ? 'Run sheet' : labels[section] || current?.[1] || 'Booking'
  const sidebar = (
    <nav className="op-nav" aria-label="Operations">
      <div className="op-nav-header">
        <span>{me.role === 'admin' ? 'Marketplace' : me.role === 'support' ? 'Support' : 'Operations'}</span>
        <button
          type="button"
          className="op-icon"
          aria-label={slim ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => {
            sessionStorage.setItem('rentora:side', slim ? '0' : '1')
            setSlim(!slim)
          }}
        >
          {slim ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>
      {items.map(([key, name, Icon]) => {
        const text = key === 'team' && admin ? 'Users' : key === 'earnings' && admin ? 'Settlements' : name
        const count =
          key === 'disputes'
            ? s.disputes.filter((a: any) => !['resolved', 'withdrawn'].includes(a.status)).length
            : key === 'inspections'
              ? s.bookings.filter((b: any) => b.status === 'collected').length
              : key === 'vendors'
                ? s.vendors.filter((v: any) => v.status === 'submitted').length
                : 0
        return (
          <Link
            key={key}
            className={'op-navitem ' + (key === section ? 'current' : '')}
            aria-current={key === section ? 'page' : undefined}
            aria-label={text}
            data-rc-tip={text}
            to={key === 'messages' ? '/messages' : '/ops/' + key}
            onClick={() => setMenu(false)}
          >
            <Icon size={17} />
            <span>{text}</span>
            {count > 0 && <b>{count}</b>}
          </Link>
        )
      })}
    </nav>
  )
  function body() {
    if (section === 'bookings' && detail) return <BookingDetail b={booking(decodeURIComponent(detail))} />
    if (driver) return <DriverSheet />
    switch (section) {
      case 'calendar':
        return <Schedule />
      case 'fleet':
        return <Fleet />
      case 'listings':
        return <Listings />
      case 'maintenance':
        return <Maintenance />
      case 'team':
        return <Users />
      case 'settings':
        return admin ? <Platform /> : <Company />
      case 'vendors':
        return <Vendors />
      case 'reviews':
        return <Reviews />
      case 'disputes':
        return <Disputes selected={detail} />
      case 'overview':
      case 'earnings':
        return <Reports earnings={section === 'earnings'} />
      case 'audit':
        return <Audit />
      default:
        return <Bookings page={section} />
    }
  }
  return (
    <div className={'op-shell ' + (slim ? 'slim ' : '') + (driver ? 'driver' : '')}>
      {!driver && <aside className="op-side">{sidebar}</aside>}
      <main className="op-main">
        <div className="op-heading">
          <div className="op-row">
            {!driver && (
              <button
                className="op-icon op-menu-toggle"
                aria-label="Open console navigation"
                aria-haspopup="dialog"
                aria-expanded={menu}
                onClick={() => setMenu(true)}
              >
                <Controls.ConsoleIcon />
              </button>
            )}
            <h1>{section === 'bookings' && detail && !driver ? 'Booking details' : title}</h1>
          </div>
          <span className="op-live">
            <i />
            {when(s.now, 'long')} CT
          </span>
        </div>
        {body()}
      </main>
      {menu && (
        <Drawer title="Console" onClose={() => setMenu(false)}>
          {sidebar}
        </Drawer>
      )}
    </div>
  )
}
