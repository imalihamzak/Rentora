import * as Controls from './controls.js'
import { useState, useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  MapPin,
  MessageSquare,
  Navigation,
  Route,
  Truck,
  UserRound,
} from 'lucide-react'
import { Equipment } from './Equipment'
import {
  amount,
  cardDate,
  Confirm,
  directions,
  Drawer,
  Empty,
  Field,
  KV,
  money,
  ms,
  Note,
  orderFor,
  Photos,
  Select,
  Sheet,
  Status,
  titleOf,
  unitIds,
  useOps,
  useSubmit,
  when,
  words,
} from './OpsKit'

export function Reassign({
  b,
  initial,
  onClose,
}: {
  b: any
  initial?: { unitId: string; replacementId: string }
  onClose: () => void
}) {
  const { unit, s } = useOps()
  const ids = unitIds(b)
  const [current, setCurrent] = useState(initial?.unitId || ids[0])
  const [target, setTarget] = useState(initial?.replacementId || '')
  const [ready, setReady] = useState(false)
  const { busy, error, run, clear } = useSubmit()
  const choices = s.units.filter(
    (a: any) => a.listingId === unit(current)?.listingId && a.status === 'active' && !ids.includes(a.id),
  )
  useEffect(() => {
    if (initial) void run('reassign', { id: b.id, ...initial, preview: true }, () => setReady(true))
  }, [])
  return (
    <Drawer title="Reassign equipment" eyebrow={b.id} onClose={onClose} small>
      <div className="op-stack">
        <Note>
          The replacement must be an available unit of the same model. Pricing and rental dates stay
          unchanged.
        </Note>
        <Select
          label="Original machine"
          value={current}
          onChange={(e) => {
            clear()
            setCurrent(e.target.value)
            setTarget('')
            setReady(false)
          }}
        >
          {ids.map((id) => (
            <option key={id} value={id}>
              {unit(id)?.code}
            </option>
          ))}
        </Select>
        <Select
          label="Replace with"
          value={target}
          onChange={(e) => {
            clear()
            setReady(false)
            setTarget(e.target.value)
          }}
        >
          <option value="">Select a machine</option>
          {choices.map((a: any) => (
            <option key={a.id} value={a.id}>
              {a.code} · {a.serial}
            </option>
          ))}
        </Select>
        {!choices.length && <Note tone="warn">No other active unit on this listing.</Note>}
        {ready && (
          <Note>
            {unit(target)?.code} is available for {cardDate(b)}. We'll check again before committing the
            change.
          </Note>
        )}
        {error}
        <button
          className="op-btn green"
          disabled={!target || busy}
          onClick={() =>
            run(
              'reassign',
              { id: b.id, version: b.version, unitId: current, replacementId: target, preview: !ready },
              () => {
                if (ready) onClose()
                else setReady(true)
              },
            )
          }
        >
          {ready ? 'Confirm reassignment' : 'Check conflicts'}
        </button>
      </div>
    </Drawer>
  )
}

const inspectionLabels: Record<string, [string, string]> = {
  prepare: ['Departure inspection', 'Save inspection & mark ready'],
  handover: ['Verify handover', 'Complete handover'],
  collect: ['Record collection', 'Confirm collection'],
  inspect: ['Return inspection', 'Clear return'],
}
function Inspection({ b, action, onClose }: { b: any; action: string; onClose: () => void }) {
  const { s, me, unit } = useOps()
  const { run, busy, error } = useSubmit()
  const units = unitIds(b).map(unit).filter(Boolean)
  const checkLabels = ['Serial matched', 'Condition checked', 'Meter & fuel verified']
  const draftKey = ['rentora:inspection', s.id, me.id, b.id, action].join(':')
  const [form, setForm] = useState<any>(() => {
    try {
      const saved = sessionStorage.getItem(draftKey)
      if (saved) return JSON.parse(saved)
    } catch {
      /* Start with a clean draft when browser storage is unavailable. */
    }
    const sample =
      action === 'prepare'
        ? 1
        : action === 'handover'
          ? 2
          : action === 'collect'
            ? 3
            : action === 'inspect' && b.id === s.damageId
              ? 4
              : 5
    return {
      photos: s.sampleMode ? ['/api/v1/sample/' + sample + '.svg'] : [],
      readings: units.map((a: any, i: number) => {
        const prev = action === 'inspect' ? b.collection : action === 'collect' ? b.proof : b.before
        const last = prev?.readings?.[i] || prev
        return {
          unitId: a.id,
          serial: s.sampleMode ? a.serial : '',
          hours: Math.max(a.hours || 0, last?.hours || 0) + (action === 'collect' && s.sampleMode ? 8 : 0),
          fuel: last?.fuel ?? a.fuel ?? 100,
          condition:
            action === 'inspect' && b.id === s.damageId ? 'Cracked side panel' : a.condition || 'Good',
        }
      }),
      checklist: s.sampleMode ? [...checkLabels] : [],
      ack: false,
      notes: '',
      items: [{ name: 'Cracked side panel', amount: '120' }],
      damage: action === 'inspect' && b.id === s.damageId,
    }
  })
  const [code, setCode] = useState('')
  const set = (key: string, val: any) => setForm({ ...form, [key]: val })
  const reading = (i: number, k: string, v: any) =>
    set(
      'readings',
      form.readings.map((r: any, j: number) => (j === i ? { ...r, [k]: v } : r)),
    )
  const cost = form.items.reduce((n: number, a: any) => n + amount(a.amount), 0)
  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(form))
    } catch {
      /* Keep the in-memory draft. */
    }
  }, [form, draftKey])
  const [label, submit] = inspectionLabels[action]
  return (
    <Drawer title={label} eyebrow={b.id + ' · ' + when(s.now)} onClose={onClose}>
      <Controls.Form
        className="op-stack"
        onSubmit={(e) => {
          e.preventDefault()
          const claim = form.damage
            ? {
                amount: cost,
                reason: form.items.map((a: any) => a.name).join(', '),
                items: form.items.map((a: any) => ({ ...a, amount: amount(a.amount) })),
              }
            : {}
          const readings = form.readings.map((a: any) => ({
            ...a,
            hours: Number(a.hours),
            fuel: Number(a.fuel),
          }))
          run(
            action,
            {
              id: b.id,
              version: b.version,
              ...readings[0],
              readings,
              photos: form.photos,
              checklist: form.checklist,
              notes: form.notes,
              ack: form.ack,
              code,
              ...claim,
            },
            () => {
              sessionStorage.removeItem(draftKey)
              onClose()
            },
          )
        }}
      >
        {action === 'inspect' && b.before && <Evidence data={b.before} title="Before rental" />}
        {action === 'handover' && (
          <Field
            label="Renter’s handover code"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            pattern="[0-9]{6}"
            placeholder="6 digits"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            hint="Ask the renter to open their booking. In the demo, switch to Renter to copy the code, then switch back."
          />
        )}
        {form.readings.map((r: any, i: number) => {
          const a = units[i]
          return (
            <fieldset className="op-grid" key={r.unitId}>
              <legend>
                {a?.code} · {a?.serial}
              </legend>
              <Field
                label="Confirm serial"
                required
                value={r.serial}
                onChange={(e) => reading(i, 'serial', e.target.value)}
              />
              <Field
                label="Condition"
                required
                value={r.condition}
                onChange={(e) => reading(i, 'condition', e.target.value)}
              />
              <Field
                type="number"
                min="0"
                step="0.1"
                label="Meter (hours)"
                required
                value={r.hours}
                onChange={(e) => reading(i, 'hours', e.target.value)}
              />
              <Field
                type="number"
                min="0"
                max="100"
                label="Fuel (%)"
                required
                value={r.fuel}
                onChange={(e) => reading(i, 'fuel', e.target.value)}
              />
            </fieldset>
          )
        })}
        <Photos
          photos={form.photos}
          setPhotos={(v) => set('photos', v)}
          sample={action === 'prepare' ? 0 : action === 'inspect' ? 5 : 2}
        />
        <label className="op-field">
          Condition notes
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
            placeholder="Record any issues or changes."
          />
        </label>
        <div className="op-checks">
          {checkLabels.map((v) => (
            <label key={v}>
              <input
                type="checkbox"
                required
                checked={form.checklist.includes(v)}
                onChange={(e) =>
                  set(
                    'checklist',
                    e.target.checked ? [...form.checklist, v] : form.checklist.filter((x: string) => x !== v),
                  )
                }
              />
              {v}
            </label>
          ))}
        </div>
        {action === 'inspect' && (
          <>
            <label className="op-check">
              <input
                type="checkbox"
                checked={form.damage}
                onChange={(e) => set('damage', e.target.checked)}
              />
              Report damage and open a claim
            </label>
            {form.damage ? (
              <div className="op-stack tight">
                {form.items.map((a: any, i: number) => (
                  <div className="op-grid" key={i}>
                    <Field
                      label="Item / reason"
                      required
                      value={a.name}
                      onChange={(e) =>
                        set(
                          'items',
                          form.items.map((v: any, j: number) =>
                            j === i ? { ...v, name: e.target.value } : v,
                          ),
                        )
                      }
                    />
                    <Field
                      label="Claim ($)"
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={a.amount}
                      onChange={(e) =>
                        set(
                          'items',
                          form.items.map((v: any, j: number) =>
                            j === i ? { ...v, amount: e.target.value } : v,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
                <div className="op-row">
                  <button
                    className="op-btn"
                    type="button"
                    onClick={() => set('items', [...form.items, { name: '', amount: '' }])}
                  >
                    Add item
                  </button>
                  {form.items.length > 1 && (
                    <button
                      className="op-btn"
                      type="button"
                      onClick={() => set('items', form.items.slice(0, -1))}
                    >
                      Remove last
                    </button>
                  )}
                </div>
                <Note tone="warn">
                  {money(cost)} requested. The deposit and payout stay frozen until resolution. Attach
                  photographs of the damage.
                </Note>
              </div>
            ) : (
              <Note>
                Passing inspection clears the unit after turnaround and releases the refundable deposit.
              </Note>
            )}
          </>
        )}
        <label className="op-check">
          <input type="checkbox" required checked={form.ack} onChange={(e) => set('ack', e.target.checked)} />
          {action === 'handover' || action === 'collect'
            ? 'Customer acknowledged the recorded condition'
            : 'I confirm the recorded inspection'}
        </label>
        {error}
        <div className="op-formfoot">
          <button className="op-btn orange wide" disabled={busy || form.photos.length === 0 || !units.length}>
            {busy ? 'Saving…' : form.damage ? 'Submit damage claim' : submit}
          </button>
          {!form.photos.length && <small>At least one photo is required.</small>}
        </div>
      </Controls.Form>
    </Drawer>
  )
}

export function Evidence({ data, title }: { data: any; title: string }) {
  return (
    <div className="op-evidence">
      <div className="op-eyebrow">{title}</div>
      {!data ? (
        <small>Awaiting inspection</small>
      ) : (
        <>
          <div className="op-photos">
            {data.photos?.map((url: string, i: number) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                <img alt={title + ' ' + (i + 1)} src={url} />
              </a>
            ))}
          </div>
          <b>{data.condition}</b>
          <span>
            {data.hours} h · {data.fuel}% fuel
          </span>
          <small>{when(data.at)}</small>
          {data.notes && <div>{data.notes}</div>}
          {data.readings?.length > 1 && (
            <details>
              <summary>All serials</summary>
              {data.readings.map((a: any) => (
                <div key={a.unitId}>
                  {a.serial} · {a.hours} h · {a.fuel}%
                </div>
              ))}
            </details>
          )}
        </>
      )}
    </div>
  )
}

function StopProgress({ b }: { b: any }) {
  const collect = ['active', 'collecting', 'collected', 'completed'].includes(b.status)
  const steps = collect
    ? ['Return due', 'Collecting', 'At yard']
    : ['Assigned', 'Accepted', 'On route', 'At site', 'Delivered']
  const step = collect
    ? b.status === 'active'
      ? 0
      : b.status === 'collecting'
        ? 1
        : 2
    : b.status === 'delivered'
      ? 4
      : b.status === 'arrived'
        ? 3
        : b.status === 'en_route'
          ? 2
          : b.accepted
            ? 1
            : 0
  const note = collect
    ? step === 2
      ? 'The yard team can now inspect this unit.'
      : step === 1
        ? 'Record fuel, hours and photos at collection.'
        : 'Check the return window before collecting.'
    : [
        'Review the equipment and site notes before accepting.',
        'Start your route in the delivery window.',
        'Mark your arrival when you reach the site.',
        'Ask the renter for the six-digit code in their booking.',
        'Delivery recorded. Waiting on the renter’s receipt.',
      ][step]
  return (
    <div className="op-stop-progress">
      <div className="op-row between">
        <span className="op-eyebrow">Stop progress</span>
        <small>
          Step {step + 1} of {steps.length}
        </small>
      </div>
      <ol>
        {steps.map((title, i) => (
          <li key={title} className={i <= step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>
            <i>{i < step ? <Check size={14} /> : i + 1}</i>
            {title}
          </li>
        ))}
      </ol>
      <p>{note}</p>
    </div>
  )
}

function RouteReplay({ b }: { b: any }) {
  const { run, error, busy } = useSubmit()
  const [playing, setPlaying] = useState(false)
  const [value, setValue] = useState<number>(b.route || 0)
  useEffect(() => {
    if (!playing) setValue(b.route || 0)
  }, [b.route, playing])
  useEffect(() => {
    if (!playing) return
    const handle = window.setTimeout(() => {
      if (value >= 100) {
        setPlaying(false)
        return
      }
      void run('route', { id: b.id, route: Math.min(value + 20, 100) }, () =>
        setValue(Math.min(value + 20, 100)),
      )
    }, 850)
    return () => window.clearTimeout(handle)
  }, [value, playing])
  const bounds = [
    [18, 90],
    [60, 90],
    [60, 44],
    [161, 44],
    [161, 75],
    [257, 75],
    [257, 25],
    [310, 25],
  ]
  const point = (progress: number) => {
    const seg = Math.min(6, Math.floor((progress * 7) / 100)),
      t = (progress * 7) / 100 - seg
    return bounds[seg].map((n, j) => n + (bounds[seg + 1][j] - n) * t)
  }
  const [x, y] = point(Math.min(100, Math.max(0, value)))
  return (
    <div className="op-stack tight">
      <svg
        className="op-route"
        viewBox="0 0 330 116"
        role="img"
        aria-label={'Demo route at ' + value + ' percent'}
      >
        <defs>
          <pattern width="32" height="27" patternUnits="userSpaceOnUse" id="route-grid">
            <rect width="32" height="27" fill="#ecebe0" stroke="#fff" strokeWidth="4" />
          </pattern>
        </defs>
        <rect width="330" height="116" fill="url(#route-grid)" />
        <path d="M173 -10 204 30 223 29 250 111 285 130" stroke="#bfdcde" strokeWidth="12" fill="none" />
        <polyline points={bounds.join(' ')} fill="none" stroke="#fff" strokeWidth="9" />
        <polyline
          points={bounds.join(' ')}
          fill="none"
          stroke="#196457"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="90" r="6" fill="#123b32" />
        <circle cx="310" cy="25" r="6" fill="#123b32" />
        <circle cx={x} cy={y} r="9" fill="#f5a33a" stroke="#123b32" strokeWidth="3" />
      </svg>
      <div className="op-row between">
        <small>Simulated route · {value}%</small>
        <button
          className="op-link"
          disabled={busy}
          onClick={() => {
            if (value >= 100) setValue(0)
            setPlaying(!playing)
          }}
        >
          <Route size={15} />
          {playing ? 'Pause' : value >= 100 ? 'Replay' : 'Play route'}
        </button>
      </div>
      {error}
    </div>
  )
}

function WorkActions({ b }: { b: any }) {
  const { s, me, user } = useOps()
  const crew = ['owner', 'fleet'].includes(me.role),
    driver = me.role === 'driver'
  const [panel, setPanel] = useState('')
  const [swap, setSwap] = useState(false)
  const { run, error, busy } = useSubmit()
  const driverOptions = s.users.filter(
    (a: any) =>
      a.role === 'driver' &&
      a.active &&
      a.vendorId === b.vendorId &&
      (!a.branchIds?.length || a.branchIds.includes(b.branchId)),
  )
  const suggestedDriver =
    driverOptions.find((a: any) => a.email === 'driver@canyon.test')?.id || driverOptions[0]?.id
  const status = b.status,
    delivery = b.mode === 'delivery'
  const id = b.id
  const send = (action: string) => run(action, { id, version: b.version })
  const button = (title: string, fn: () => void) => (
    <button className="op-btn orange wide" disabled={busy} onClick={fn}>
      {title}
      <ArrowRight size={17} />
    </button>
  )
  let next: ReactNode = null
  if (crew) {
    if (status === 'pending')
      next = (
        <>
          <Note>
            Respond before {when(b.businessExpiry || b.expiresAt)}. Approval captures the quoted charge and
            places a separate security hold.
          </Note>
          <Confirm
            label="Approve request"
            action="approve"
            payload={{ id }}
            message="Reserve the assigned equipment and collect the quoted amount in the simulator?"
            requireReason={false}
            buttonClass="op-btn orange wide"
          />
          <Confirm
            label="Decline request"
            action="reject"
            payload={{ id }}
            message="The renter will be notified and the allocated equipment released."
          />
        </>
      )
    if (status === 'confirmed') next = button('Prepare machine', () => setPanel('prepare'))
    if (status === 'ready' && !delivery) next = button('Verify handover', () => setPanel('handover'))
    if (status === 'active' && !delivery) next = button('Record collection', () => setPanel('collect'))
    if (status === 'collected') next = button('Inspect return', () => setPanel('inspect'))
  }
  if (driver) {
    if (!b.accepted && status === 'ready') next = button('Accept stop', () => send('accept'))
    else if (status === 'ready') next = button('Start route', () => send('start'))
    if (status === 'en_route') next = button('Mark arrived', () => send('arrive'))
    if (status === 'arrived') next = button('Verify handover', () => setPanel('handover'))
    if (status === 'active') next = button('Start collection', () => send('collectStart'))
    if (status === 'collecting') next = button('Record collection', () => setPanel('collect'))
  }
  return (
    <div className="op-stack">
      {b.exception && <Note tone="warn">{b.exception}</Note>}
      {b.overdue && (
        <Note tone="warn">
          Past the scheduled return. Follow up to arrange collection.{' '}
          {b.lateProposal > 0 && (
            <>Proposed late fee {money(b.lateProposal)} · pending review, no charge posted.</>
          )}
        </Note>
      )}
      {crew && ['ready', 'active'].includes(status) && delivery && (
        <Controls.Form
          className="op-stack tight"
          onSubmit={(e) => {
            e.preventDefault()
            run(
              'assign',
              { id, driverId: new FormData(e.currentTarget).get('driverId'), version: b.version },
              undefined,
              'Driver assigned. The route is now on their run sheet.',
            )
          }}
        >
          {driverOptions.length ? (
            <>
              <Select
                label="Delivery & collection driver"
                name="driverId"
                defaultValue={b.driverId || suggestedDriver}
                required
              >
                {driverOptions.map((a: any) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
              <button className={'op-btn ' + (b.driverId ? '' : 'orange wide')} disabled={busy}>
                {b.driverId ? 'Reassign driver' : 'Assign driver'}
              </button>
            </>
          ) : (
            <Note>Invite a driver with access to this branch before assigning the stop.</Note>
          )}
        </Controls.Form>
      )}
      {b.driverId && crew && (
        <div className="op-row">
          <Truck size={16} />
          {user(b.driverId)?.name || 'Driver assigned'} · {b.accepted ? 'Accepted' : 'Awaiting acceptance'}
        </div>
      )}
      {driver && <StopProgress b={b} />}
      {driver && ['en_route', 'collecting'].includes(status) && <RouteReplay b={b} />}
      {error}
      {status === 'delivered' && !driver && (
        <Note>Waiting for the renter to acknowledge receipt in their booking.</Note>
      )}
      {next && <div className={'op-stack tight ' + (driver ? 'op-next' : '')}>{next}</div>}
      {driver && ['en_route', 'arrived', 'collecting'].includes(status) && (
        <Confirm
          label="Report failed stop"
          action="failStop"
          payload={{ id }}
          message="The yard will be notified so delivery or collection can be rearranged."
        />
      )}
      {crew && ['confirmed', 'ready'].includes(status) && (
        <div className="op-row">
          <button className="op-btn" onClick={() => setSwap(true)}>
            Reassign unit
          </button>
          <Confirm
            label="Cancel hire"
            action="cancel"
            payload={{ id }}
            message={
              'Release all equipment, refund ' +
              money(b.captured - b.refund) +
              ' to the renter and release the ' +
              money(b.held) +
              ' security hold.'
            }
            tone="danger"
          />
          {ms(s.now) >= ms(b.start) && (
            <Confirm
              label="No-show"
              action="noShow"
              payload={{ id }}
              message={
                'Return ' +
                money(Math.max(0, b.captured - b.refund - Math.round(b.quote.rental / 2))) +
                ' to the renter, retain up to half the equipment rent and release the ' +
                money(b.held) +
                ' security hold.'
              }
            />
          )}
        </div>
      )}
      {panel && <Inspection b={b} action={panel} onClose={() => setPanel('')} />}
      {swap && <Reassign b={b} onClose={() => setSwap(false)} />}
    </div>
  )
}

export function Payout({ b }: { b: any }) {
  return (
    <Confirm
      label={b.payout === 'failed' ? 'Retry payout' : 'Run payout'}
      action="payout"
      message={
        <>
          Send <b>{money(b.net)}</b> to the vendor’s simulated account for {b.id}. A successful payout is
          final.
        </>
      }
      payload={{ id: b.id }}
      buttonClass="op-btn green"
      defaultReason="Inspection cleared, statement checked"
    >
      <Select label="Simulator" name="scenario">
        <option value="success">Success</option>
        <option value="failure">Payout failure</option>
      </Select>
    </Confirm>
  )
}

export function Totals({ b }: { b: any }) {
  const { me } = useOps()
  const q = b.quote || {}
  return (
    <div className="op-stack tight">
      <div className="op-eyebrow">Simulated settlement</div>
      <KV k="Equipment rental">{money(q.rental)}</KV>
      <KV k="Delivery + collection">{money((q.delivery || 0) + (q.collection || 0))}</KV>
      {!!(q.extra || q.addons) && <KV k="Options & fees">{money((q.extra || 0) + (q.addons || 0))}</KV>}
      <KV k="Rental captured">{money(b.captured)}</KV>
      {!!b.refund && <KV k="Returned to renter">−{money(b.refund)}</KV>}
      {!!b.damage && <KV k="Damage recovery">+{money(b.damage)}</KV>}
      <KV k="Renter cost">{money((b.captured || 0) + (b.damage || 0) - (b.refund || 0))}</KV>
      <hr />
      <KV k="Security hold">{money(q.deposit)}</KV>
      <KV k="Held now">{money(b.held)}</KV>
      <KV k="Released">{money(b.released)}</KV>
      <hr />
      <KV k="Platform fee">−{money(b.fee)}</KV>
      <div className="op-total">
        <KV k="Vendor net">{money(b.net)}</KV>
      </div>
      <KV k="Payout">
        <Status value={b.payout || 'pending'} />
      </KV>
      {b.refundBlocked && <Note tone="warn">Payout blocked until the failed refund is retried.</Note>}
      {['available', 'failed'].includes(b.payout) && !b.refundBlocked && b.net > 0 && <Payout b={b} />}
      {['owner', 'admin'].includes(me.role) &&
        ['confirmed', 'ready', 'completed'].includes(b.status) &&
        b.captured > b.refund &&
        b.payout !== 'paid' && (
          <Confirm
            action="refund"
            label="Issue refund"
            payload={{ id: b.id }}
            message="This will reduce the renter’s cost and vendor settlement. A credit note will be recorded."
          >
            <Field
              label="Refund ($)"
              name="amount"
              type="number"
              min="0.01"
              max={(b.captured - b.refund) / 100}
              step="0.01"
              required
            />
            <Select label="Simulator" name="scenario">
              <option value="success">Success</option>
              <option value="failure">Failure</option>
            </Select>
          </Confirm>
        )}
    </div>
  )
}

export function DriverSheet() {
  const { s, unit } = useOps()
  const [tab, setTab] = useState<'routes' | 'history'>('routes')
  const active = (b: any) =>
    ['ready', 'confirmed', 'en_route', 'arrived', 'delivered', 'active', 'collecting'].includes(b.status)
  const rows = s.bookings
    .filter((b: any) => active(b) === (tab === 'routes'))
    .sort((a: any, b: any) => orderFor(s, a) - orderFor(s, b) || ms(a.start) - ms(b.start))
  return (
    <div className="op-stack">
      <div className="op-segments">
        {(['routes', 'history'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} aria-pressed={t === tab}>
            {t === 'routes' ? 'Assigned stops' : 'History'}
          </button>
        ))}
      </div>
      {!rows.length && (
        <Empty title="No stops in this view" hint="New assignments appear here automatically." />
      )}
      {rows.map((b: any, i: number) => {
        const collect = ['active', 'collecting'].includes(b.status)
        return (
          <Link
            key={b.id}
            to={'/ops/bookings/' + b.id}
            className={'op-stop ' + (!i && tab === 'routes' ? 'featured' : '')}
          >
            <div className="op-row between">
              <span className="op-eyebrow">
                {!i && tab === 'routes' ? 'Next stop · ' : ''}
                {collect ? 'Collection' : 'Delivery'}
              </span>
              <Status value={b.status} />
            </div>
            <div className="op-row">
              <CalendarDays size={17} />
              <strong>{when(collect ? b.end : b.start, 'long')}</strong>
            </div>
            <h3>{directions(b)}</h3>
            <div className="op-row between">
              <div>
                {titleOf(b)}
                <br />
                <small>
                  {unitIds(b)
                    .map((a) => unit(a)?.code)
                    .join(', ')}{' '}
                  · {b.id}
                </small>
              </div>
              <span className="op-icon">
                <ArrowRight size={18} />
              </span>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
export function BookingDetail({ b, compact = false }: { b: any; compact?: boolean }) {
  const { s, me, unit, branch, listing } = useOps()
  if (!b) return <Empty title="This booking is unavailable." />
  const driver = me.role === 'driver',
    crew = ['owner', 'fleet'].includes(me.role)
  const finance = ['owner', 'admin'].includes(me.role)
  const issue = s.disputes?.find((d: any) => d.bookingId === b.id)
  const docs = [
    ...(b.termsAt ? ['agreement'] : []),
    ...(b.proof ? ['handover'] : []),
    ...(b.after ? ['return'] : []),
    ...(finance && b.invoice ? ['invoice'] : []),
    ...(finance && b.captured ? ['receipt', 'statement'] : []),
    ...(finance && b.refund ? ['credit'] : []),
    ...(finance && b.damage ? ['adjustment'] : []),
  ]
  const stop = ['active', 'collecting'].includes(b.status) ? b.end : b.start
  return (
    <div className={'op-stack' + (driver ? ' op-mobile' : '')}>
      {!compact && (
        <div className="op-row between">
          <Link className="op-link" to={driver ? '/ops/deliveries' : '/ops/bookings'}>
            <ArrowLeft size={15} />
            {driver ? 'Run sheet' : 'All bookings'}
          </Link>
          {(crew || (me.role === 'support' && s.threads.some((t: any) => t.bookingId === b.id))) && (
            <Link className="op-btn" to={'/messages?bookingId=' + b.id}>
              <MessageSquare size={15} />
              Message
            </Link>
          )}
        </div>
      )}
      <div className="op-row between">
        <h2>{b.id}</h2>
        <Status value={b.status} />
      </div>
      <div className={compact || driver ? 'op-stack' : 'op-split'}>
        <div className="op-stack">
          <Sheet className="op-details">
            <div className="op-stack">
              {driver && (
                <div className="op-eyebrow">
                  {stop === b.end ? 'Collection' : 'Delivery'} window · {when(stop)} CT
                </div>
              )}
              {b.items.map((item: any) => (
                <div key={item.listingId} className="op-row nowrap">
                  <Equipment listing={listing(item.listingId) || item} className="op-machine" />
                  <div>
                    <h3>{item.title}</h3>
                    {item.unitIds?.map((a: string) => (
                      <div className="op-serial" key={a}>
                        {unit(a)?.code} · {unit(a)?.serial}
                      </div>
                    ))}
                    {item.addons?.length > 0 && <small>{item.addons.join(', ')}</small>}
                  </div>
                </div>
              ))}
              <div className="op-stack tight">
                {b.renterName && (
                  <div className="op-row">
                    <UserRound size={16} />
                    {b.renterName}
                  </div>
                )}
                {!driver && (
                  <div className="op-row">
                    <CalendarDays size={16} />
                    {cardDate(b)} CT
                  </div>
                )}
                <div className="op-row nowrap">
                  <MapPin size={16} />
                  {b.mode === 'delivery' ? b.address : branch(b.branchId)?.address || 'Branch pickup'}
                </div>
                {b.notes && <Note>{b.notes}</Note>}
              </div>
            </div>
          </Sheet>
          {(crew || driver) && <WorkActions key={b.id + '-' + b.status} b={b} />}
          {issue && (
            <Link className="op-callout" to={'/ops/disputes/' + issue.id}>
              <div>
                <b>{issue.reason}</b>
                <br />
                <small>Claim · {words(issue.status)}</small>
              </div>
              <ChevronRight />
            </Link>
          )}
          {!driver && (b.before || b.after) && (
            <Sheet title="Inspection evidence">
              <div className="op-grid padded">
                <Evidence title="Departure" data={b.before} />
                <Evidence title="Return" data={b.after} />
              </div>
              {(b.proof || b.collection) && (
                <details className="op-details">
                  <summary>Handover & collection</summary>
                  <div className="op-grid">
                    <Evidence title="Handover" data={b.proof} />
                    <Evidence title="Collection" data={b.collection} />
                  </div>
                </details>
              )}
            </Sheet>
          )}
          {!driver && (
            <Sheet title="History">
              <ol className="op-timeline">
                {[...b.timeline].reverse().map((t: any, i: number) => (
                  <li key={i}>
                    <span>{t.text}</span>
                    <small>
                      {when(t.at)} · {t.actor}
                    </small>
                  </li>
                ))}
              </ol>
            </Sheet>
          )}
        </div>
        {!driver && (
          <div className="op-stack">
            {finance && (
              <Sheet className="op-details">
                <Totals b={b} />
              </Sheet>
            )}
            {!!docs.length && (
              <Sheet title="Documents">
                {docs.map((doc) => (
                  <a
                    key={doc}
                    className="op-doc"
                    href={'/api/v1/doc/' + encodeURIComponent(b.id) + '/' + doc}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <FileText size={17} />
                    {words(doc)}
                    <Download size={16} />
                  </a>
                ))}
              </Sheet>
            )}
            {b.quote?.terms && (
              <details className="op-details op-sheet">
                <summary>Rental terms</summary>
                <p>{b.quote.terms}</p>
              </details>
            )}
            {me.role === 'admin' && (
              <>
                <Sheet title="Simulator events">
                  {s.events
                    .filter((a: any) => a.bookingId === b.id)
                    .map((a: any) => (
                      <div key={a.id} className="op-doc">
                        {words(a.type)} <span>{money(a.amount)}</span>
                      </div>
                    ))}
                  <div className="op-row padded">
                    <Confirm
                      action="simulate"
                      payload={{ id: b.id, scenario: 'duplicate' }}
                      label="Replay duplicate"
                      message="Recheck event deduplication for this booking."
                      requireReason={false}
                    />
                    {['failed', 'expired'].includes(b.status) && (
                      <Confirm
                        action="simulate"
                        payload={{ id: b.id, scenario: 'late' }}
                        label="Replay late payment"
                        message="Simulate a late payment and its reversal."
                        requireReason={false}
                      />
                    )}
                  </div>
                </Sheet>
                <Sheet title="Ledger">
                  {s.ledger
                    .filter((a: any) => a.bookingId === b.id)
                    .map((a: any) => (
                      <div className="op-doc" key={a.id}>
                        <div>
                          {words(a.type)}
                          <br />
                          <small>
                            {a.debit} → {a.credit}
                          </small>
                        </div>
                        <span>{money(a.amount)}</span>
                      </div>
                    ))}
                </Sheet>
              </>
            )}
          </div>
        )}
      </div>
      {compact && (
        <Link className="op-btn green" to={'/ops/bookings/' + b.id}>
          Open full booking <ArrowRight size={16} />
        </Link>
      )}
    </div>
  )
}
