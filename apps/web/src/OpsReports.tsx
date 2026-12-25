import * as Controls from './controls.js'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, ChevronRight, Download, ReceiptText, Star } from 'lucide-react'
import { Evidence, Payout, Totals } from './OpsBooking'
import {
  amount,
  cardDate,
  Confirm,
  Drawer,
  Empty,
  Field,
  hour,
  KV,
  local,
  money,
  ms,
  Note,
  orderFor,
  Pager,
  Photos,
  Search,
  searchMatches,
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

export function Disputes({ selected }: { selected?: string }) {
  const { s, me, booking, user } = useOps()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [photos, setPhotos] = useState<string[]>([])
  const { run, error, busy } = useSubmit()
  const rows = s.disputes.filter(
    (d: any) =>
      searchMatches(q, d.bookingId, d.reason, booking(d.bookingId)?.renterName) &&
      (!status || d.status === status),
  )
  const d = s.disputes.find((v: any) => v.id === selected || v.bookingId === selected)
  const b = d && booking(d.bookingId)
  const [decision, setDecision] = useState(
    String((d?.recommendation ?? (s.sampleMode && b?.id === s.damageId ? 7500 : (d?.amount ?? 0))) / 100),
  )
  const approve = amount(decision)
  if (!d || !b)
    return (
      <Sheet
        title="Damage claims"
        actions={
          <div className="op-row">
            <Search value={q} onChange={setQ} placeholder="Reference or reason" />
            <Controls.Select
              className="op-select"
              aria-label="Case status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {['open', 'challenged', 'escalated', 'withdrawn', 'resolved'].map((v) => (
                <option key={v} value={v}>
                  {words(v)}
                </option>
              ))}
            </Controls.Select>
          </div>
        }
      >
        <Table
          labels={['Reference', 'Reason', 'Requested', 'Opened', 'Status', 'Action']}
          empty={!rows.length}
        >
          {rows.map((v: any) => (
            <tr key={v.id}>
              <td>
                <Link className="op-link" to={'/ops/disputes/' + v.id}>
                  {v.bookingId}
                </Link>
                <small>{booking(v.bookingId)?.renterName}</small>
              </td>
              <td>{v.reason}</td>
              <td>{money(v.amount)}</td>
              <td>{when(v.at)}</td>
              <td>
                <Status value={v.status} />
              </td>
              <td>
                <Link className="op-btn" to={'/ops/disputes/' + v.id}>
                  Open case <ChevronRight size={14} />
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      </Sheet>
    )
  const admin = me.role === 'admin',
    support = me.role === 'support',
    closed = ['resolved', 'withdrawn'].includes(d.status)
  return (
    <div className="op-stack">
      <div className="op-row between">
        <Link className="op-link" to="/ops/disputes">
          <ArrowLeft size={15} />
          All claims
        </Link>
        <Link className="op-link" to={'/ops/bookings/' + b.id}>
          Booking {b.id}
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="op-split">
        <div className="op-stack">
          <Sheet title={d.reason} actions={<Status value={d.status} />}>
            <div className="op-stack padded">
              <div>
                <b>{titleOf(b)}</b>
                <br />
                <small>
                  {b.renterName} · {cardDate(b)}
                </small>
              </div>
              <div className="op-grid">
                <Evidence title="Before hire" data={b.before} />
                <Evidence title="After return" data={b.after} />
              </div>
              {d.items.map((a: any, i: number) => (
                <KV k={a.name} key={i}>
                  {money(a.amount)}
                </KV>
              ))}
            </div>
          </Sheet>
          <Sheet title="Case history">
            <ol className="op-timeline">
              <li>
                <span>Claim opened for {money(d.amount)}</span>
                <small>
                  {when(d.at)} · {user(d.supportId)?.name || 'Marketplace support'}
                </small>
              </li>
              {d.comments.map((c: any, i: number) => (
                <li key={i}>
                  <span>
                    {c.internal && <b>Internal · </b>}
                    {c.text}
                  </span>
                  <small>
                    {when(c.at)} · {c.actor}
                  </small>
                  <div className="op-photos">
                    {c.photos?.map((url: string) => (
                      <a href={url} key={url} target="_blank" rel="noreferrer">
                        <img src={url} alt="Case evidence" />
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
            {!closed && (
              <Controls.Form
                className="op-stack padded"
                onSubmit={(e) => {
                  e.preventDefault()
                  const el = e.currentTarget,
                    f = new FormData(el)
                  run(
                    'comment',
                    { id: b.id, text: f.get('text'), internal: f.has('internal'), photos },
                    () => {
                      el.reset()
                      setPhotos([])
                    },
                  )
                }}
              >
                <label className="op-field">
                  Comment
                  <textarea rows={2} name="text" required placeholder="Add findings or context" />
                </label>
                <Photos photos={photos} setPhotos={setPhotos} label="Supporting images" />
                {(admin || support) && (
                  <label className="op-check">
                    <input name="internal" type="checkbox" />
                    Internal support note
                  </label>
                )}
                {error}
                <button className="op-btn" disabled={busy}>
                  Post comment
                </button>
              </Controls.Form>
            )}
          </Sheet>
        </div>
        <div className="op-stack">
          <Sheet title="Deposit decision">
            <div className="op-stack padded">
              <KV k="Claimed">{money(d.amount)}</KV>
              <KV k="Deposit">{money(b.quote.deposit)}</KV>
              {d.recommendation != null && <KV k="Recommended">{money(d.recommendation)}</KV>}
              {closed ? (
                <>
                  <KV k="Approved damage">{money(d.resolution)}</KV>
                  <KV k="Released">{money(b.released)}</KV>
                  {!!b.damage && (
                    <a
                      className="op-link"
                      target="_blank"
                      rel="noreferrer"
                      href={'/api/v1/doc/' + b.id + '/adjustment'}
                    >
                      Adjustment PDF <Download size={16} />
                    </a>
                  )}
                </>
              ) : (
                <>
                  <Note tone="warn">
                    Funds are frozen while this claim is open. The customer can respond before capture.
                  </Note>
                  {(admin || support) && (
                    <Field
                      label="Proposed amount ($)"
                      type="number"
                      min={0}
                      step="0.01"
                      max={d.amount / 100}
                      value={decision}
                      onChange={(e) => setDecision(e.target.value)}
                    />
                  )}
                  {admin && ['challenged', 'escalated'].includes(d.status) && (
                    <>
                      <div className="op-stack tight">
                        <KV k="Capture">{money(approve)}</KV>
                        <KV k="Release">{money(b.held - approve)}</KV>
                        <hr />
                        <KV k="Final renter cost">{money(b.captured - b.refund + approve)}</KV>
                        <KV k="Vendor entitlement">{money(b.net + approve)}</KV>
                        <KV k="Platform keeps">{money(b.fee)}</KV>
                      </div>
                      {approve >= 0 && approve <= Math.min(d.amount, b.held) && decision !== '' ? (
                        <Confirm
                          action="resolve"
                          payload={{ id: b.id, amount: approve }}
                          label="Resolve claim"
                          buttonClass="op-btn green"
                          message={
                            'Capture ' +
                            money(approve) +
                            ' and release ' +
                            money(b.held - approve) +
                            '. Both parties will be notified. The vendor can then receive their settlement.'
                          }
                        />
                      ) : (
                        <Note tone="error">Enter an amount within the claim and held funds.</Note>
                      )}
                    </>
                  )}
                  {support && (
                    <Confirm
                      action="recommend"
                      payload={{ id: b.id, amount: approve }}
                      label="Recommend resolution"
                      buttonClass="op-btn green"
                      message={
                        'Escalate with a recommendation of ' +
                        money(approve) +
                        '. Only an administrator can approve the adjustment.'
                      }
                    />
                  )}
                  {(admin || support) && d.status !== 'escalated' && (
                    <Confirm
                      action="escalate"
                      payload={{ id: b.id }}
                      label="Escalate"
                      message="Refer this case for a final administrator decision."
                    />
                  )}
                  {!admin && !support && (
                    <Confirm
                      action="withdraw"
                      payload={{ id: b.id }}
                      label="Withdraw claim"
                      requireReason={false}
                      message="Close the claim and release the entire security hold."
                    />
                  )}
                </>
              )}
            </div>
          </Sheet>
          {closed && ['owner', 'admin'].includes(me.role) && (
            <Sheet className="op-details">
              <Totals b={b} />
            </Sheet>
          )}
        </div>
      </div>
    </div>
  )
}

export function Reviews() {
  const { s, me, listing, own } = useOps()
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<any>()
  const { run, error, busy } = useSubmit()
  const rows = s.reviews.filter(
    (r: any) => own(r) && searchMatches(q, r.name, r.text, listing(r.listingId)?.title),
  )
  return (
    <Sheet
      title={rows.length + ' reviews'}
      actions={<Search value={q} onChange={setQ} placeholder="Review or author" />}
    >
      {!rows.length && <Empty />}
      {rows.map((r: any) => (
        <div className="op-review" key={r.id}>
          <div className="op-row between">
            <div>
              <b>{r.name}</b> · {listing(r.listingId)?.title}
              <small>{when(r.at)}</small>
            </div>
            <div className="op-row">
              <Star size={15} />
              {r.rating}/5 <Status value={r.hidden ? 'hidden' : 'published'} />
            </div>
          </div>
          <p>{r.text}</p>
          {r.reply && (
            <Note>
              <b>Vendor reply</b>
              <br />
              {r.reply}
            </Note>
          )}
          {r.reason && <small>Moderation · {r.reason}</small>}
          <div>
            {me.role === 'owner' ? (
              <button className="op-link" onClick={() => setSelected(r)}>
                {r.reply ? 'Edit reply' : 'Reply'}
              </button>
            ) : (
              <Confirm
                label={r.hidden ? 'Restore review' : 'Hide review'}
                action="moderate"
                payload={{ id: r.id, hidden: !r.hidden }}
                message={
                  r.hidden
                    ? 'This review will count toward the public rating again.'
                    : 'Exclude this review from the public listing and rating.'
                }
              />
            )}
          </div>
        </div>
      ))}
      {selected && (
        <Drawer title="Vendor reply" onClose={() => setSelected(null)} small>
          <Controls.Form
            className="op-stack"
            onSubmit={(e) => {
              e.preventDefault()
              run('reply', { id: selected.id, text: new FormData(e.currentTarget).get('text') }, () =>
                setSelected(null),
              )
            }}
          >
            <p>{selected.text}</p>
            <label className="op-field">
              Public reply
              <textarea name="text" rows={4} required defaultValue={selected.reply} />
            </label>
            {error}
            <button className="op-btn green" disabled={busy}>
              Publish reply
            </button>
          </Controls.Form>
        </Drawer>
      )}
    </Sheet>
  )
}

export function Audit() {
  const { s } = useOps()
  const [q, setQ] = useState('')
  const [index, setIndex] = useState(1)
  const rows = s.audits.filter((a: any) => searchMatches(q, a.actor, a.action, a.ref, a.reason))
  return (
    <div className="op-stack">
      <Sheet
        title="Audit history"
        actions={
          <Search
            value={q}
            onChange={(v) => {
              setIndex(1)
              setQ(v)
            }}
            placeholder="Actor, reference or action"
          />
        }
      >
        <Table labels={['Actor', 'Action', 'Reference', 'Reason', 'At (CT)']} empty={!rows.length}>
          {rows.slice((index - 1) * 12, index * 12).map((a: any) => (
            <tr key={a.id}>
              <td>{a.actor}</td>
              <td>{a.action}</td>
              <td>{a.ref}</td>
              <td>{a.reason || '—'}</td>
              <td>{when(a.at)}</td>
            </tr>
          ))}
        </Table>
        <Pager page={index} total={rows.length} onChange={setIndex} />
      </Sheet>
      <Sheet title="Background jobs">
        <Table labels={['Type', 'Status', 'Attempts', 'Last error', '']} empty={!s.jobs.length}>
          {s.jobs.map((a: any) => (
            <tr key={a.id}>
              <td>{a.type}</td>
              <td>
                <Status value={a.status} />
              </td>
              <td>{a.attempts}</td>
              <td>{a.error || '—'}</td>
              <td>
                {a.status === 'failed' && (
                  <Confirm
                    label="Retry"
                    action="retry"
                    payload={{ id: a.id }}
                    requireReason={false}
                    message="Queue another attempt with the same event identifier."
                  />
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Sheet>
    </div>
  )
}

function sum(rows: any[], key: string) {
  return rows.reduce((n: number, b: any) => n + (b[key] || 0), 0)
}
function percent(n: number, d: number) {
  return d > 0 ? ((n * 100) / d).toFixed(1) + '%' : '—'
}
export function Reports({ earnings }: { earnings: boolean }) {
  const { s, me, own, vendor, booking } = useOps()
  const [yard, setYard] = useState('')
  const [from, setFrom] = useState(local(s.now).minus({ days: 45 }).toISODate()!)
  const [to, setTo] = useState(local(s.now).plus({ days: 14 }).toISODate()!)
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [index, setIndex] = useState(1)
  const [focus, setFocus] = useState('')
  const start = +local(from),
    end = +local(to).plus({ days: 1 })
  const matches = (b: any) => !yard || yard === b.branchId
  const finance = me.role !== 'fleet'
  const eligible = s.bookings.filter(matches)
  const rows = eligible.filter((b: any) => ms(b.start) >= start && ms(b.start) < end)
  const searchRows = (s.searches || []).filter((a: any) => matches(a) && ms(a.at) >= start && ms(a.at) < end)
  const searches = yard
    ? searchRows
    : Array.from(new Map(searchRows.map((a: any, i: number) => [a.id || i, a])).values())
  const excluded = ['failed', 'expired', 'hold', 'rejected', 'pending']
  const paid = rows.filter((b: any) => !excluded.includes(b.status))
  const billable = eligible.filter(
    (b: any) =>
      ![...excluded, 'cancelled', 'no_show'].includes(b.status) && ms(b.start) < end && ms(b.end) > start,
  )
  const units = s.units.filter((u: any) => own(u) && matches(u) && u.status !== 'retired')
  const hours = (b: any) => Math.max(0, Math.min(end, ms(b.end)) - Math.max(start, ms(b.start))) / hour
  const downtime = s.maintenance.reduce(
    (n: number, m: any) =>
      n +
      (units.some((u: any) => u.id === m.unitId)
        ? hours({ ...m, end: m.finishedAt && ms(m.finishedAt) < ms(m.end) ? m.finishedAt : m.end })
        : 0),
    0,
  )
  const booked = billable.reduce(
    (n: number, b: any) =>
      n + hours(b) * unitIds(b).filter((id) => units.some((u: any) => u.id === id)).length,
    0,
  )
  const capacity = ((end - start) / hour) * units.length - downtime
  const available = paid.filter(
    (b: any) => ['available', 'failed'].includes(b.payout) && !b.refundBlocked && b.net > 0,
  )
  const pending = paid.filter((b: any) => b.payout !== 'paid' && !available.includes(b) && b.net > 0)
  const settled = paid.filter((b: any) => b.payout === 'paid')
  const metrics: [string, string, any[], string][] = []
  const count = (label: string, list: any[], caption: string) =>
    metrics.push([label, String(list.length), list, caption])
  if (finance) {
    metrics.push(
      ['Vendor net', money(sum(paid, 'net')), paid, 'After refunds and fees'],
      ['Available', money(sum(available, 'net')), available, 'Ready for payout'],
      ['Pending', money(sum(pending, 'net')), pending, 'Not cleared for payout'],
      ['Paid out', money(sum(settled, 'net')), settled, 'Simulated payouts'],
    )
    metrics.push(
      [
        'Revenue',
        money(sum(paid, 'captured') - sum(paid, 'refund') + sum(paid, 'damage')),
        paid,
        'Net renter charges',
      ],
      ['Commission', money(sum(paid, 'fee')), paid, 'Platform income'],
    )
    for (const [key, label, note] of [
      ['refund', 'Refunds', 'Captured funds returned'],
      ['held', 'Open deposits', 'Excluded from revenue'],
      ['damage', 'Damage', 'Approved recovery'],
    ]) {
      const list = paid.filter((b: any) => b[key] > 0)
      metrics.push([label, money(sum(list, key)), list, note])
    }
  }
  if (!earnings) {
    count('Bookings', paid, 'Confirmed or previously paid')
    count(
      'Active',
      rows.filter((b: any) => ['active', 'collecting'].includes(b.status)),
      'In customer possession',
    )
    count(
      'Overdue',
      rows.filter((b: any) => b.overdue),
      'Awaiting collection',
    )
    count(
      'Cancelled',
      rows.filter((b: any) => ['cancelled', 'no_show'].includes(b.status)),
      'Includes no-shows',
    )
    metrics.push(
      ['Booked days', (booked / 24).toFixed(1), billable, 'Unit hours ÷ 24'],
      ['Utilization', percent(booked, capacity), billable, 'Excludes scheduled downtime'],
      ['Searches', String(searches.length), searches, 'Logged search events'],
      ['Bookings / search', percent(paid.length, searches.length), paid, 'Volume ratio, not attribution'],
    )
  }
  const source = metrics.find(([k]) => k === filter)?.[2] || (earnings ? paid : rows)
  const listings =
    filter === 'Searches'
      ? source
      : source
          .filter(
            (b: any) =>
              searchMatches(q, b.id, b.renterName, titleOf(b), vendor(b.vendorId)?.name) &&
              (!status || status === b.payout),
          )
          .sort(
            (a: any, b: any) =>
              Number(b.id === s.tourBookingId) - Number(a.id === s.tourBookingId) ||
              Number(available.includes(b)) - Number(available.includes(a)) ||
              ms(b.start) - ms(a.start),
          )
  const b = focus && booking(focus)
  const change = () => {
    setIndex(1)
    setFilter('')
    setStatus('')
    setQ('')
  }
  return (
    <div className="op-stack">
      <div className="op-row between rc-report">
        <div className="op-row bottom">
          <Field
            type="date"
            label="From"
            value={from}
            onChange={(e) => {
              change()
              setFrom(e.target.value)
            }}
          />
          <Field
            type="date"
            label="Through"
            value={to}
            onChange={(e) => {
              change()
              setTo(e.target.value)
            }}
          />
          <Controls.Select
            className="op-select"
            aria-label="Branch"
            value={yard}
            onChange={(e) => {
              change()
              setYard(e.target.value)
            }}
          >
            <option value="">All branches</option>
            {s.branches.filter(own).map((v: any) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Controls.Select>
        </div>
        {finance && (
          <a className="op-btn" href="/api/v1/export.csv" download>
            <Download size={15} />
            All bookings CSV
          </a>
        )}
      </div>
      {!from || !to || start >= end ? (
        <Note tone="error">Choose a valid date range.</Note>
      ) : (
        <>
          <div className="op-metrics">
            {metrics.slice(0, earnings ? 4 : 8).map(([key, value, , caption]) => (
              <button
                className={filter === key ? 'active' : ''}
                key={key}
                onClick={() => {
                  change()
                  setFilter(filter === key ? '' : key)
                }}
              >
                <span>
                  {key}
                  <ArrowUpRight size={15} />
                </span>
                <b>{value}</b>
                <small>{caption}</small>
              </button>
            ))}
          </div>
          {metrics.length > (earnings ? 4 : 8) && (
            <div className="op-secondary">
              {metrics.slice(earnings ? 4 : 8).map(([key, value, , caption]) => (
                <button
                  key={key}
                  data-rc-tip={caption}
                  aria-pressed={filter === key}
                  onClick={() => {
                    change()
                    setFilter(filter === key ? '' : key)
                  }}
                >
                  {key}
                  <strong>{value}</strong>
                </button>
              ))}
            </div>
          )}
          <details className="op-formula">
            <summary>How these totals work · simulated data</summary>
            <p>
              Amounts use rentals starting in the selected Central dates, at their current balances. Revenue
              includes approved damage and excludes refunds and deposit holds. Vendor net subtracts platform
              fees. Available excludes blocked refunds. The CSV covers all accessible records.
            </p>
            <p>
              Booked unit hours count the portion inside the period, without buffers, cancellations or
              tentative orders. Utilization divides {booked.toFixed(1)} booked hours by{' '}
              {Math.max(0, capacity).toFixed(1)} non-retired unit hours after {downtime.toFixed(1)} scheduled
              service hours. Ratios show a dash for zero capacity. Search ratio compares booking starts to
              recorded search events by event date. It may exceed 100%.
            </p>
          </details>
          <Sheet
            title={filter || (earnings ? 'Statements' : 'Bookings')}
            actions={
              <div className="op-row">
                {filter && (
                  <button className="op-link" onClick={change}>
                    Clear metric
                  </button>
                )}
                {filter !== 'Searches' && (
                  <Search
                    value={q}
                    onChange={(v) => {
                      setIndex(1)
                      setQ(v)
                    }}
                    placeholder="Find booking"
                  />
                )}
                {finance && filter !== 'Searches' && (
                  <Controls.Select
                    className="op-select"
                    aria-label="Payout status"
                    value={status}
                    onChange={(e) => {
                      setIndex(1)
                      setStatus(e.target.value)
                    }}
                  >
                    <option value="">All payouts</option>
                    {['pending', 'paid', 'available', 'failed'].map((k) => (
                      <option key={k} value={k}>
                        {words(k)}
                      </option>
                    ))}
                  </Controls.Select>
                )}
              </div>
            }
          >
            {filter === 'Searches' ? (
              <Table labels={['Search query', 'At (CT)']} empty={!listings.length}>
                {listings.slice((index - 1) * 12, index * 12).map((v: any, i: number) => (
                  <tr key={i}>
                    <td>{v.q || 'All equipment'}</td>
                    <td>{when(v.at)}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Table
                labels={
                  finance
                    ? ['Booking', 'Equipment', 'Renter cost', 'Fee', 'Vendor net', 'Payout', '']
                    : ['Booking', 'Equipment', 'Rental', 'Status', '']
                }
                empty={!listings.length}
              >
                {listings.slice((index - 1) * 12, index * 12).map((v: any) => (
                  <tr key={v.id}>
                    <td>
                      <Link className="op-link" to={'/ops/bookings/' + v.id}>
                        {v.id}
                      </Link>
                      <small>{v.renterName}</small>
                    </td>
                    <td>
                      {titleOf(v)}
                      <small>{when(v.start)}</small>
                    </td>
                    {finance ? (
                      <>
                        <td>{money(v.captured - v.refund + v.damage)}</td>
                        <td>{money(v.fee)}</td>
                        <td>
                          <b>{money(v.net)}</b>
                        </td>
                        <td>
                          <Status value={v.refundBlocked ? 'blocked' : v.payout} />
                        </td>
                        <td>
                          <div className="op-row nowrap">
                            {available.includes(v) && <Payout b={v} />}
                            <button
                              className="op-icon"
                              aria-label={'Statement ' + v.id}
                              onClick={() => setFocus(v.id)}
                            >
                              <ReceiptText size={16} />
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td>{cardDate(v)}</td>
                        <td>
                          <Status value={v.status} />
                        </td>
                        <td>
                          <Link className="op-link" to={'/ops/bookings/' + v.id}>
                            Open
                          </Link>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </Table>
            )}
            <Pager page={index} total={listings.length} onChange={setIndex} />
          </Sheet>
        </>
      )}
      {b && (
        <Drawer title="Vendor statement" eyebrow={b.id} onClose={() => setFocus('')}>
          <div className="op-stack">
            <div>
              <h3>{titleOf(b)}</h3>
              <small>
                {cardDate(b)} · {vendor(b.vendorId)?.name}
              </small>
            </div>
            <Totals b={b} />
            {!!b.captured && (
              <a
                className="op-btn"
                href={'/api/v1/doc/' + b.id + '/statement'}
                target="_blank"
                rel="noreferrer"
              >
                <Download size={16} />
                Statement PDF
              </a>
            )}
          </div>
        </Drawer>
      )}
    </div>
  )
}
