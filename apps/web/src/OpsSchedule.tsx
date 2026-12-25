import * as Controls from './controls.js'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ClipboardCheck,
  MoveRight,
  Plus,
  TriangleAlert,
  Truck,
  Wrench,
} from 'lucide-react'
import { Equipment } from './Equipment'
import { BookingDetail, Reassign } from './OpsBooking'
import {
  cardDate,
  Confirm,
  Drawer,
  Empty,
  Field,
  fromLocal,
  hour,
  KV,
  local,
  ms,
  Note,
  orderFor,
  Search,
  searchMatches,
  Select,
  Sheet,
  Status,
  Table,
  titleOf,
  unitIds,
  useOps,
  useSubmit,
  when,
  words,
} from './OpsKit'

const excluded = ['failed', 'expired', 'rejected', 'cancelled', 'no_show']
const mutable = ['confirmed', 'ready']
function related(b: any) {
  return !excluded.includes(b.status)
}
export function MaintenanceForm({ unitId = '', onClose }: { unitId?: string; onClose: () => void }) {
  const { s, own, listing } = useOps()
  const { run, error, busy } = useSubmit()
  const from = local(s.now).plus({ hours: 1 }).startOf('hour')
  const opts = s.units.filter((u: any) => own(u) && u.status !== 'retired')
  const [machine, setMachine] = useState(unitId || opts[0]?.id)
  const [start, setStart] = useState(from.toFormat("yyyy-MM-dd'T'HH:mm"))
  const [end, setEnd] = useState(from.plus({ hours: 4 }).toFormat("yyyy-MM-dd'T'HH:mm"))
  const conflicts = s.bookings.filter(
    (b: any) =>
      related(b) &&
      !['disputed', 'completed'].includes(b.status) &&
      unitIds(b).includes(machine) &&
      ms(b.occupiedStart || b.start) < ms(fromLocal(end)) &&
      ms(b.occupiedEnd || b.end) > ms(fromLocal(start)),
  )
  return (
    <Drawer title="Schedule maintenance" eyebrow="Block availability" onClose={onClose} small>
      <Controls.Form
        className="op-stack"
        onSubmit={(e) => {
          e.preventDefault()
          run(
            'maintenance',
            {
              unitId: machine,
              start: fromLocal(start),
              end: fromLocal(end),
              reason: new FormData(e.currentTarget).get('reason'),
            },
            onClose,
          )
        }}
      >
        <Select label="Equipment" required value={machine} onChange={(e) => setMachine(e.target.value)}>
          {opts.map((a: any) => (
            <option value={a.id} key={a.id}>
              {a.code} · {listing(a.listingId)?.model}
            </option>
          ))}
        </Select>
        <Field
          type="datetime-local"
          step="3600"
          label="Start (Central)"
          value={start}
          required
          onChange={(e) => setStart(e.target.value)}
        />
        <Field
          type="datetime-local"
          step="3600"
          label="End (Central)"
          value={end}
          required
          onChange={(e) => setEnd(e.target.value)}
        />
        <Field label="Service reason" name="reason" required placeholder="Hydraulic inspection" />
        {!!conflicts.length && (
          <Note tone="warn">
            Overlaps{' '}
            {conflicts.map((b: any) => (
              <Link className="op-link" to={'/ops/bookings/' + b.id} key={b.id}>
                {b.id}
              </Link>
            ))}
            . Reassign or choose a different window.
          </Note>
        )}
        {error}
        <button className="op-btn green" disabled={busy || !!conflicts.length}>
          Block this time
        </button>
      </Controls.Form>
    </Drawer>
  )
}
export function Maintenance() {
  const { s, own, unit } = useOps()
  const [add, setAdd] = useState('')
  const reminders = s.units.filter(
    (a: any) => own(a) && a.status !== 'retired' && (a.status === 'service' || a.serviceAt - a.hours <= 40),
  )
  const risk = s.bookings.filter((b: any) => b.overdue || b.exception)
  const rows = [...s.maintenance].sort(
    (a: any, b: any) =>
      Number(a.status === 'completed') - Number(b.status === 'completed') || ms(b.start) - ms(a.start),
  )
  return (
    <div className="op-stack">
      <Sheet
        title="Service history"
        actions={
          <button className="op-btn green" onClick={() => setAdd('any')}>
            <Plus size={16} />
            Block time
          </button>
        }
      >
        <Table labels={['Machine', 'Service window', 'Reason', 'Status', 'Action']} empty={!rows.length}>
          {rows.map((m: any) => (
            <tr key={m.id}>
              <td>
                <strong>{unit(m.unitId)?.code}</strong>
              </td>
              <td>
                {when(m.start)}
                <br />
                <small>to {when(m.end)}</small>
              </td>
              <td>
                {m.reason}
                <br />
                <small>{m.resolution}</small>
              </td>
              <td>
                <Status value={m.status} />
              </td>
              <td>
                {m.status === 'scheduled' ? (
                  <Confirm
                    label="Close service"
                    action="finishMaintenance"
                    payload={{ id: m.id, unitId: m.unitId, version: m.version }}
                    message="Closing releases this block. Confirm the machine can return to service and record the work performed."
                  />
                ) : (
                  when(m.finishedAt)
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Sheet>
      <div className="op-columns">
        <Sheet title="Service reminders">
          {reminders.length ? (
            reminders.map((a: any) => (
              <div key={a.id} className="op-doc">
                <Wrench size={16} />
                <div>
                  {a.code}
                  <br />
                  <small>
                    {a.hours} h · Service at {a.serviceAt} h
                  </small>
                </div>
                <button className="op-link" onClick={() => setAdd(a.id)}>
                  Schedule
                </button>
              </div>
            ))
          ) : (
            <Empty title="No service due within 40 hours" />
          )}
        </Sheet>
        <Sheet title="Exceptions">
          {risk.length ? (
            risk.map((b: any) => (
              <Link to={'/ops/bookings/' + b.id} key={b.id} className="op-doc">
                <TriangleAlert size={17} />
                <div>
                  {b.id}
                  <br />
                  <small>{b.exception || 'Return overdue'}</small>
                </div>
                <ChevronRight size={16} />
              </Link>
            ))
          ) : (
            <Empty title="No open exceptions" />
          )}
        </Sheet>
      </div>
      {add && <MaintenanceForm unitId={add === 'any' ? '' : add} onClose={() => setAdd('')} />}
    </div>
  )
}

export function Schedule() {
  const { s, own, listing, branch, unit, booking } = useOps()
  const today = local(s.now).startOf('day')
  const [view, setView] = useState('Week')
  const [anchor, setAnchor] = useState(today.minus({ days: 1 }))
  const [q, setQ] = useState('')
  const [yard, setYard] = useState('')
  const [category, setCategory] = useState('')
  const [selected, setSelected] = useState('')
  const [swap, setSwap] = useState<any>(null)
  const [adding, setAdding] = useState(false)
  const [service, setService] = useState('')
  const [queue, setQueue] = useState(true)
  const [folds, setFolds] = useState<string[]>([])
  const [drag, setDrag] = useState<any>(null)
  const daily = view === 'Day',
    monthly = view === 'Month',
    agenda = view === 'List'
  const base = monthly ? anchor.startOf('month') : anchor
  const finish = monthly ? base.plus({ months: 1 }) : base.plus({ days: daily ? 1 : 7 })
  const count = monthly ? base.daysInMonth! : daily ? finish.diff(base, 'hours').hours : 7
  function dateAt(i: number) {
    return daily ? base.plus({ hours: i }) : base.plus({ days: i })
  }
  function pct(time: number) {
    if (time <= +base) return 0
    if (time >= +finish) return 100
    if (daily) return (100 * (time - Number(base))) / (Number(finish) - Number(base))
    const dt = local(new Date(time).toISOString())
    const day = dt.startOf('day')
    return (
      (100 *
        (day.diff(base, 'days').days +
          (time - Number(day)) / (Number(day.plus({ days: 1 })) - Number(day)))) /
      count
    )
  }
  const shown = (start: number, end: number) => start < +finish && end > +base
  const units = s.units.filter(
    (u: any) =>
      own(u) &&
      u.status !== 'retired' &&
      (!yard || u.branchId === yard) &&
      (!category || listing(u.listingId)?.category === category) &&
      searchMatches(q, u.code, u.serial, listing(u.listingId)?.title, listing(u.listingId)?.model),
  )
  const allowed = new Set(units.map((a: any) => a.id))
  const bookings = s.bookings.filter((b: any) => related(b) && unitIds(b).some((id) => allowed.has(id)))
  const tasks = bookings
    .filter((b: any) => !['hold', 'disputed', 'completed'].includes(b.status))
    .sort((a: any, b: any) => orderFor(s, a) - orderFor(s, b) || ms(a.start) - ms(b.start))
  const jobs = s.maintenance.filter((m: any) => allowed.has(m.unitId) && m.status === 'scheduled')
  const bars: any[] = bookings
    .flatMap((b: any) =>
      unitIds(b)
        .filter((id) => allowed.has(id))
        .map((id) => {
          const l = listing(unit(id)?.listingId)
          const start = ms(b.start),
            end = ms(b.end)
          return {
            id: b.id,
            asset: id,
            start,
            end,
            left: ms(b.occupiedStart) || start - (l?.prep || 0) * hour,
            right: ms(b.occupiedEnd) || end + (l?.turnaround || 0) * hour,
            label: b.renterName || b.id,
            tone: b.overdue
              ? 'late'
              : b.status === 'pending' || b.status === 'hold'
                ? 'pending'
                : b.status === 'completed' || b.status === 'disputed' || b.status === 'collected'
                  ? 'past'
                  : ['active', 'delivered', 'collecting', 'en_route', 'arrived'].includes(b.status)
                    ? 'hire'
                    : 'reserved',
            status: b.overdue ? 'Overdue' : words(b.status),
          }
        }),
    )
    .concat(
      jobs.map((m: any) => ({
        id: m.id,
        asset: m.unitId,
        start: ms(m.start),
        end: ms(m.end),
        left: ms(m.start),
        right: ms(m.end),
        label: m.reason,
        tone: 'service',
        status: 'Maintenance',
      })),
    )
    .filter((a: any) => shown(a.left, a.right))
    .sort((a: any, b: any) => a.start - b.start)
  const groups = new Map<string, any[]>()
  for (const a of units) {
    const key = (branch(a.branchId)?.name || 'Yard') + ' / ' + (listing(a.listingId)?.category || 'Tools')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(a)
  }
  const move = (dir: number) =>
    setAnchor(monthly ? base.plus({ months: dir }) : base.plus({ days: dir * (daily ? 1 : 7) }))
  const selectView = (v: string) => {
    setView(v)
    if (+today >= +base && +today < +finish)
      setAnchor(v === 'Week' || v === 'List' ? today.minus({ days: 1 }) : today)
  }
  const heading = monthly
    ? base.toFormat('MMMM yyyy')
    : daily
      ? base.toFormat('MMM d, yyyy')
      : base.toFormat('MMM d') +
        ' – ' +
        finish
          .minus({ days: 1 })
          .toFormat(base.month === finish.minus({ days: 1 }).month ? 'd, yyyy' : 'MMM d, yyyy')
  const dates = Array.from({ length: count }, (_, i) => dateAt(i))
  const details = jobs.find((m: any) => m.id === service)
  const openBar = (a: any) => (a.tone === 'service' ? setService(a.id) : setSelected(a.id))
  return (
    <div className="op-stack">
      <div className="op-row between">
        <div className="op-row">
          <Search placeholder="Find an asset" value={q} onChange={setQ} />
          <Controls.Select
            className="op-select"
            aria-label="Yard"
            value={yard}
            onChange={(e) => setYard(e.target.value)}
          >
            <option value="">All branches</option>
            {s.branches.filter(own).map((a: any) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Controls.Select>
          <Controls.Select
            className="op-select"
            aria-label="Equipment type"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All equipment</option>
            {s.categories.map((a: string) => (
              <option key={a}>{a}</option>
            ))}
          </Controls.Select>
        </div>
        <div className="op-row">
          <button className="op-btn" aria-pressed={queue} onClick={() => setQueue(!queue)}>
            <ClipboardCheck size={16} />
            Work queue ({tasks.length})
          </button>
          <button className="op-btn green" onClick={() => setAdding(true)}>
            <Plus size={16} />
            Block time
          </button>
        </div>
      </div>
      <div className={'op-schedule ' + (queue ? 'with-queue' : '')}>
        <Sheet className="op-board">
          <div className="op-cal-header">
            <div className="op-row">
              <button className="op-icon" aria-label="Previous period" onClick={() => move(-1)}>
                <ChevronLeft size={16} />
              </button>
              <button className="op-icon" aria-label="Next period" onClick={() => move(1)}>
                <ChevronRight size={16} />
              </button>
              <h3>{heading}</h3>
              <button
                className="op-link"
                onClick={() => setAnchor(view === 'Week' || agenda ? today.minus({ days: 1 }) : today)}
              >
                Today
              </button>
            </div>
            <div className="op-segments">
              {['Day', 'Week', 'Month', 'List'].map((v) => (
                <button aria-pressed={v === view} onClick={() => selectView(v)} key={v}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="op-legend">
            {[
              ['reserved', 'Reserved'],
              ['hire', 'On hire'],
              ['service', 'Service'],
              ['past', 'Returned'],
              ['prep', 'Prep'],
              ['turn', 'Turnaround'],
              ['late', 'Overdue'],
            ].map(([tone, name]) => (
              <span key={tone}>
                <i className={tone} />
                {name}
              </span>
            ))}
          </div>
          {agenda ? (
            <Table labels={['Asset', 'Rental / block', 'From', 'Until', '']} empty={!bars.length}>
              {bars.map((a) => (
                <tr key={a.id + a.asset}>
                  <td>{unit(a.asset)?.code}</td>
                  <td>
                    {a.label}
                    <br />
                    <small>{a.status}</small>
                  </td>
                  <td>{when(a.start)}</td>
                  <td>{when(a.end)}</td>
                  <td>
                    <button className="op-link" onClick={() => openBar(a)}>
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
          ) : !units.length ? (
            <Empty title="No matching assets" />
          ) : (
            <div className="op-scrollcal" tabIndex={0} role="region" aria-label="Fleet timeline">
              <div
                className="op-cal"
                style={{ '--n': count, minWidth: monthly ? 1250 : daily ? 1340 : 720 } as CSSProperties}
              >
                <div className="op-cal-days">
                  <div className="op-lock">
                    <b>Equipment</b>
                    <small>{units.length} assets · CT</small>
                  </div>
                  {dates.map((d) => (
                    <button
                      key={+d}
                      onClick={() => {
                        setAnchor(d.startOf('day'))
                        setView('Day')
                      }}
                      className={today.hasSame(d, 'day') ? 'current' : ''}
                    >
                      <small>{daily ? d.toFormat('a') : d.toFormat(monthly ? 'ccccc' : 'ccc')}</small>
                      <span>{d.toFormat(daily ? 'h' : 'd')}</span>
                    </button>
                  ))}
                </div>
                {Array.from(groups).map(([key, rows]) => (
                  <div key={key}>
                    <button
                      className="op-group"
                      aria-expanded={!folds.includes(key)}
                      onClick={() =>
                        setFolds(folds.includes(key) ? folds.filter((k) => k !== key) : [...folds, key])
                      }
                    >
                      <span>
                        <ChevronDown size={13} />
                        {key}
                        <b>{rows.length}</b>
                      </span>
                    </button>
                    {!folds.includes(key) &&
                      rows.map((a: any) => (
                        <div key={a.id} className="op-assetrow">
                          <div className="op-lock">
                            <Equipment listing={listing(a.listingId) || {}} className="op-thumb" />
                            <div>
                              <strong>{a.code}</strong>
                              <small>{listing(a.listingId)?.model}</small>
                            </div>
                          </div>
                          <div
                            className={
                              'op-track ' +
                              (drag && unit(drag.unitId)?.listingId === a.listingId && drag.unitId !== a.id
                                ? 'target'
                                : '')
                            }
                            onDragOver={(e) => {
                              if (
                                drag &&
                                unit(drag.unitId)?.listingId === a.listingId &&
                                drag.unitId !== a.id
                              )
                                e.preventDefault()
                            }}
                            onDrop={(e) => {
                              e.preventDefault()
                              if (drag) setSwap({ ...drag, replacementId: a.id })
                              setDrag(null)
                            }}
                          >
                            {dates.map((d) => (
                              <span className={'op-tick ' + (d.weekday > 5 ? 'weekend' : '')} key={+d} />
                            ))}
                            {bars
                              .filter((v) => v.asset === a.id)
                              .map((v) => {
                                const draggable = mutable.includes(booking(v.id)?.status)
                                const left = pct(v.start),
                                  width = pct(v.end) - left
                                return (
                                  <div key={v.id}>
                                    {v.left < v.start && shown(v.left, v.start) && (
                                      <i
                                        data-rc-tip={'Preparation · ' + when(v.left)}
                                        className="op-buffer prep"
                                        style={{ left: pct(v.left) + '%', width: left - pct(v.left) + '%' }}
                                      />
                                    )}
                                    {v.right > v.end && shown(v.end, v.right) && (
                                      <i
                                        data-rc-tip={'Turnaround until ' + when(v.right)}
                                        className="op-buffer turn"
                                        style={{
                                          left: pct(v.end) + '%',
                                          width: pct(v.right) - pct(v.end) + '%',
                                        }}
                                      />
                                    )}
                                    {width > 0 && (
                                      <button
                                        className={
                                          'op-bar ' + v.tone + (width < (monthly ? 5 : 7) ? ' narrow' : '')
                                        }
                                        style={{ left: left + '%', width: width + '%' }}
                                        onClick={() => openBar(v)}
                                        data-rc-tip={
                                          v.label +
                                          ' · ' +
                                          v.status +
                                          ' · ' +
                                          when(v.start) +
                                          ' – ' +
                                          when(v.end)
                                        }
                                        aria-label={v.status + ' ' + v.label + ' on ' + a.code}
                                        draggable={draggable}
                                        onDragStart={(e) => {
                                          e.dataTransfer.setData('text/plain', v.id)
                                          setDrag({ id: v.id, unitId: a.id })
                                        }}
                                        onDragEnd={() => setDrag(null)}
                                      >
                                        {width < (monthly ? 5 : 7) ? (
                                          v.tone === 'late' ? (
                                            <TriangleAlert size={14} />
                                          ) : (
                                            <CalendarDays size={13} />
                                          )
                                        ) : (
                                          <>
                                            <b>
                                              {v.tone === 'service' && <Wrench size={12} />}
                                              {v.label}
                                            </b>
                                            <span>{v.status}</span>
                                          </>
                                        )}
                                      </button>
                                    )}
                                  </div>
                                )
                              })}
                          </div>
                        </div>
                      ))}
                  </div>
                ))}
                {ms(s.now) >= +base && ms(s.now) < +finish && (
                  <div className="op-now">
                    <i style={{ left: pct(ms(s.now)) + '%' }} />
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="op-cal-footer">
            <MoveRight size={16} />
            Open a reservation to review or reassign. Drag to another matching unit for a conflict check.
          </div>
        </Sheet>
        {queue && (
          <Sheet className="op-queue" title="Work queue" actions={<span>{tasks.length}</span>}>
            {!tasks.length && <Empty title="No outstanding work" />}
            {tasks.map((b: any) => {
              const label = b.overdue
                ? 'Overdue return'
                : b.exception
                  ? 'Resolve issue'
                  : (
                      {
                        pending: 'Review request',
                        confirmed: 'Prepare machine',
                        collected: 'Inspect return',
                        ready: b.driverId ? 'Dispatch scheduled' : 'Assign driver',
                        active: 'Collect equipment',
                        delivered: 'Awaiting receipt',
                        collecting: 'Collecting',
                        arrived: 'At site',
                        en_route: 'In transit',
                      } as Record<string, string>
                    )[b.status] || words(b.status)
              const Icon =
                b.overdue || b.exception
                  ? TriangleAlert
                  : b.status === 'collected'
                    ? ClipboardCheck
                    : b.status === 'confirmed'
                      ? Clock3
                      : Truck
              return (
                <button key={b.id} className="op-task" onClick={() => setSelected(b.id)}>
                  <span className={'op-task-icon ' + (b.exception || b.overdue ? 'warn' : '')}>
                    <Icon size={16} />
                  </span>
                  <div>
                    <b>{label}</b>
                    <span>
                      {unitIds(b)
                        .map((id) => unit(id)?.code)
                        .join(', ')}
                    </span>
                    <small>
                      {when(['active', 'collected', 'collecting'].includes(b.status) ? b.end : b.start)}
                    </small>
                  </div>
                  <ChevronRight size={14} />
                </button>
              )
            })}
          </Sheet>
        )}
      </div>
      {selected && (
        <Drawer title="Booking details" onClose={() => setSelected('')}>
          <BookingDetail b={booking(selected)} compact />
        </Drawer>
      )}
      {swap && <Reassign b={booking(swap.id)} initial={swap} onClose={() => setSwap(null)} />}
      {adding && <MaintenanceForm onClose={() => setAdding(false)} />}
      {details && (
        <Drawer
          title={details.reason}
          eyebrow={unit(details.unitId)?.code}
          onClose={() => setService('')}
          small
        >
          <div className="op-stack">
            <KV k="Start">{when(details.start)}</KV>
            <KV k="End">{when(details.end)}</KV>
            <Link className="op-btn green" to="/ops/maintenance">
              Manage service
            </Link>
          </div>
        </Drawer>
      )}
    </div>
  )
}
