import * as Controls from './controls.js'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Building2, Check, ChevronRight, Pencil, Plus, X } from 'lucide-react'
import { Equipment } from './Equipment'
import {
  amount,
  Confirm,
  Drawer,
  Empty,
  Field,
  KV,
  money,
  Note,
  Photos,
  Search,
  searchMatches,
  Select,
  Sheet,
  Status,
  Table,
  userRole,
  useOps,
  local,
  useSubmit,
  when,
  words,
} from './OpsKit'
import { MaintenanceForm } from './OpsSchedule'

const rates: Record<string, string> = {
  hourly: 'Hourly ($)',
  daily: 'Daily ($)',
  weekly: 'Weekly ($)',
  deposit: 'Deposit ($)',
  extra: 'Flat extras ($)',
}
const times: Record<string, string> = {
  minHours: 'Minimum hours',
  lead: 'Lead time (h)',
  prep: 'Preparation (h)',
  turnaround: 'Turnaround (h)',
}
function ListingForm({ item, onClose }: { item: any; onClose: () => void }) {
  const { s, own } = useOps()
  const { run, busy, error } = useSubmit()
  const [photos, setPhotos] = useState<string[]>(item.images || [])
  const [addons, setAddons] = useState<any[]>(item.addons || [])
  const [category, setCategory] = useState(item.category || s.categories[0])
  const [specs, setSpecs] = useState<string[][]>(Object.entries(item.specs || {}))
  const [preview, setPreview] = useState<any>()
  const [parseError, setParseError] = useState('')
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const data: any = {
      ...Object.fromEntries(f),
      images: photos,
      category,
      id: item.id,
      version: item.version,
      specs: Object.fromEntries(specs.filter((x) => x[0].trim())),
      addons: addons.map((a) => ({ name: a.name, stock: Number(a.stock), price: a.price })),
    }
    if (Object.keys(data.specs).length !== specs.length) {
      setParseError('Complete all specification names and remove duplicates.')
      return
    }
    setParseError('')
    for (const k of Object.keys(rates)) data[k] = amount(f.get(k))
    for (const k of Object.keys(times)) data[k] = Number(f.get(k))
    for (const k of ['delivery', 'pickup', 'instant']) data[k] = f.has(k)
    if ((e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'preview') {
      setPreview(data)
      return
    }
    run('listing', data, onClose)
  }
  const hint =
    (
      {
        Excavators: 'Dig depth',
        Lifts: 'Platform height',
        Generators: 'Power output',
        Trailers: 'Payload',
        Compactors: 'Drum width',
      } as Record<string, string>
    )[category] || 'Working width'
  return (
    <Drawer title={item.id ? 'Edit listing' : 'Create listing'} eyebrow="Catalog" onClose={onClose}>
      <Controls.Form className="op-stack" onSubmit={submit}>
        {item.id && (
          <Note tone="warn">
            Saving returns this offer to draft. Submit it for approval to resume sales. Existing bookings keep
            their price.
          </Note>
        )}
        <Field label="Public title" name="title" required defaultValue={item.title} />
        <div className="op-grid">
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {s.categories.map((c: string) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select label="Branch" required name="branchId" defaultValue={item.branchId}>
            {s.branches.filter(own).map((a: any) => (
              <option value={a.id} key={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Field label="Model" name="model" required defaultValue={item.model} />
          <Field label="Capacity" name="capacity" required defaultValue={item.capacity} />
        </div>
        <label className="op-field">
          Description
          <textarea rows={3} name="description" required defaultValue={item.description} />
        </label>
        <Photos photos={photos} setPhotos={setPhotos} label="Gallery" />
        <h3>Specifications</h3>
        {specs.map((pair, i) => (
          <div key={i} className="op-spec">
            {pair.map((t, j) => (
              <Field
                key={j}
                label={j ? 'Value' : 'Specification'}
                placeholder={j ? 'Value' : hint}
                required
                value={t}
                onChange={(e) =>
                  setSpecs(
                    specs.map((row, n) =>
                      n === i ? row.map((v, k) => (k === j ? e.target.value : v)) : row,
                    ),
                  )
                }
              />
            ))}
            <button
              className="op-icon"
              type="button"
              aria-label="Remove specification"
              onClick={() => setSpecs(specs.filter((_, n) => n !== i))}
            >
              <X size={16} />
            </button>
          </div>
        ))}
        <button className="op-btn" type="button" onClick={() => setSpecs([...specs, ['', '']])}>
          Add specification
        </button>
        <h3>Pricing & availability</h3>
        <div className="op-grid">
          {Object.entries(rates).map(([k, label]) => (
            <Field
              type="number"
              step="0.01"
              min={['deposit', 'extra'].includes(k) ? 0 : 0.01}
              key={k}
              label={label}
              required
              name={k}
              defaultValue={item[k] != null ? item[k] / 100 : ['deposit', 'extra'].includes(k) ? 0 : ''}
            />
          ))}
          {Object.entries(times).map(([k, label]) => (
            <Field
              type="number"
              min={k === 'minHours' ? 1 : 0}
              key={k}
              label={label}
              required
              name={k}
              defaultValue={item[k] ?? 1}
            />
          ))}
        </div>
        <div className="op-checks">
          {['pickup', 'delivery', 'instant'].map((k) => (
            <label key={k}>
              <input type="checkbox" defaultChecked={item[k] ?? true} name={k} />
              {k === 'instant' ? 'Instant booking' : words(k)}
            </label>
          ))}
        </div>
        <label className="op-field">
          Rental rules
          <textarea rows={2} name="rules" defaultValue={item.rules} />
        </label>
        <h3>Optional accessories</h3>
        {addons.map((a, i) => (
          <div key={i} className="op-stack tight">
            <Field
              label="Accessory"
              required
              value={a.name}
              onChange={(e) =>
                setAddons(addons.map((v, j) => (j === i ? { ...v, name: e.target.value } : v)))
              }
            />
            <div className="op-spec">
              <Field
                label="Price ($)"
                required
                type="number"
                min={0}
                step="0.01"
                defaultValue={a.price / 100}
                onChange={(e) =>
                  setAddons(addons.map((v, j) => (j === i ? { ...v, price: amount(e.target.value) } : v)))
                }
              />
              <Field
                label="Stock"
                required
                type="number"
                min={0}
                value={a.stock}
                onChange={(e) =>
                  setAddons(addons.map((v, j) => (j === i ? { ...v, stock: e.target.value } : v)))
                }
              />
              <button
                className="op-icon"
                type="button"
                aria-label="Remove accessory"
                onClick={() => setAddons(addons.filter((_, j) => i !== j))}
              >
                <X size={16} />
              </button>
            </div>
          </div>
        ))}
        <button
          className="op-btn"
          type="button"
          onClick={() => setAddons([...addons, { name: '', price: 0, stock: 1 }])}
        >
          Add accessory
        </button>
        {parseError && <Note tone="error">{parseError}</Note>}
        {error}
        <div className="op-formfoot op-row end">
          <button className="op-btn" value="preview">
            Preview
          </button>
          <button className="op-btn green" disabled={busy}>
            Save draft
          </button>
        </div>
      </Controls.Form>
      {preview && (
        <Drawer title="Listing preview" onClose={() => setPreview(null)}>
          <ListingInfo item={preview} />
        </Drawer>
      )}
    </Drawer>
  )
}
function ListingInfo({ item: l }: { item: any }) {
  const { branch } = useOps()
  return (
    <div className="op-stack">
      <div className="op-equipment">
        <Equipment listing={l} />
      </div>
      <div className="op-photos">
        {l.images?.map((img: string) => (
          <a target="_blank" rel="noreferrer" href={img} key={img}>
            <img src={img} alt={l.title} />
          </a>
        ))}
      </div>
      <h3>{l.title}</h3>
      <p>{l.description}</p>
      <div>
        {l.category} · {l.model} · {l.capacity} · {branch(l.branchId)?.name}
      </div>
      <div className="op-stack tight">
        {Object.entries(l.specs).map(([k, v]) => (
          <KV k={k} key={k}>
            {String(v)}
          </KV>
        ))}
        <hr />
        {Object.entries(rates).map(([k, label]) => (
          <KV k={label} key={k}>
            {money(l[k])}
          </KV>
        ))}
        <hr />
        {Object.entries(times).map(([k, label]) => (
          <KV k={label} key={k}>
            {l[k]}
          </KV>
        ))}
        {l.addons.map((a: any) => (
          <KV k={a.name} key={a.name}>
            {money(a.price)} · {a.stock} available
          </KV>
        ))}
      </div>
      <Note>
        {l.instant ? 'Instant booking' : 'Request to book'} ·{' '}
        {[l.pickup ? 'Pickup' : '', l.delivery ? 'Delivery' : ''].filter(Boolean).join(' & ')}
        <br />
        {l.rules}
      </Note>
      {l.reason && <Note tone="warn">{l.reason}</Note>}
    </div>
  )
}
export function Listings() {
  const { me, s, own, branch, vendor } = useOps()
  const admin = me.role === 'admin'
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState<any>()
  const [view, setView] = useState<any>()
  const [newUnit, setNewUnit] = useState<any>()
  const { error, run, busy } = useSubmit()
  const rows = s.listings
    .filter(
      (a: any) =>
        own(a) &&
        (!status || status === a.status) &&
        searchMatches(q, a.model, a.category, a.title, vendor(a.vendorId)?.name),
    )
    .sort((a: any, b: any) => Number(b.status === 'submitted') - Number(a.status === 'submitted'))
  const counts = (a: any) => s.units.filter((u: any) => u.listingId === a.id && u.status !== 'retired').length
  const control = (a: any, status: string, label: string, message?: string) => {
    const payload = { id: a.id, status, version: a.version }
    return message ? (
      <Confirm key={status} action="listingStatus" label={label} payload={payload} message={message} />
    ) : (
      <button className="op-btn" disabled={busy} onClick={() => run('listingStatus', payload)}>
        {label}
      </button>
    )
  }
  return (
    <div className="op-stack">
      {error}
      <div className="op-row between">
        <div className="op-row">
          <Search value={q} onChange={setQ} placeholder="Find equipment" />
          <Controls.Select
            className="op-select"
            aria-label="Listing status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {['submitted', 'approved', 'paused', 'draft', 'rejected', 'archived'].map((v) => (
              <option key={v} value={v}>
                {words(v)}
              </option>
            ))}
          </Controls.Select>
        </div>
        {!admin && (
          <button className="op-btn green" onClick={() => setEditing({})}>
            <Plus size={16} />
            Create listing
          </button>
        )}
      </div>
      <Sheet>
        <Table
          labels={['Equipment', admin ? 'Vendor' : 'Branch', 'Rate', 'Status', 'Actions']}
          empty={!rows.length}
        >
          {rows.map((a: any) => (
            <tr key={a.id}>
              <td>
                <button className="op-row nowrap" onClick={() => setView(a)}>
                  <Equipment className="op-thumb" listing={a} />
                  <div className="op-left">
                    <b>{a.title}</b>
                    <small>
                      {a.model} · {counts(a)} units
                    </small>
                  </div>
                </button>
              </td>
              <td>{admin ? vendor(a.vendorId)?.name : branch(a.branchId)?.name}</td>
              <td>{money(a.daily)}/day</td>
              <td>
                <Status value={a.status} />
              </td>
              <td>
                <div className="op-row">
                  <button className="op-link" onClick={() => setView(a)}>
                    Preview
                  </button>
                  {admin ? (
                    <>
                      {a.status === 'submitted' &&
                        control(
                          a,
                          'approved',
                          'Approve',
                          'Publish this listing on the marketplace once the company is approved.',
                        )}
                      {['approved', 'submitted'].includes(a.status) &&
                        control(
                          a,
                          'rejected',
                          'Reject',
                          'Remove this listing from public search. Existing hires remain valid.',
                        )}
                    </>
                  ) : (
                    a.status !== 'archived' && (
                      <>
                        <button
                          className="op-icon"
                          onClick={() => setEditing(a)}
                          aria-label={'Edit ' + a.title}
                        >
                          <Pencil size={15} />
                        </button>
                        {!counts(a) && (
                          <button className="op-btn" onClick={() => setNewUnit(a)}>
                            Add unit
                          </button>
                        )}
                        {['draft', 'rejected'].includes(a.status) &&
                          !!counts(a) &&
                          control(a, 'submitted', 'Submit')}
                        {a.status === 'approved' && control(a, 'paused', 'Pause')}
                        {a.status === 'paused' && control(a, 'approved', 'Publish')}
                      </>
                    )
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Sheet>
      {editing && <ListingForm item={editing} onClose={() => setEditing(null)} />}
      {newUnit && <UnitForm a={{ listingId: newUnit.id }} onClose={() => setNewUnit(null)} />}
      {view && (
        <Drawer title={view.model} eyebrow={words(view.status)} onClose={() => setView(null)}>
          <div className="op-stack">
            <ListingInfo item={view} />
            {view.status === 'approved' && (
              <Link to={'/equipment/' + view.slug} className="op-btn">
                View public page <ArrowUpRight size={16} />
              </Link>
            )}
            {!admin && view.status !== 'archived' && (
              <Confirm
                action="listingStatus"
                label="Archive listing"
                payload={{ id: view.id, version: view.version, status: 'archived' }}
                message="This permanently closes the offer to new rentals. Existing obligations stay in place."
                tone="danger"
                done={() => setView(null)}
              />
            )}
          </div>
        </Drawer>
      )}
    </div>
  )
}
function UnitForm({ a, onClose }: { a: any; onClose: () => void }) {
  const { s, own, me } = useOps()
  const { run, error, busy } = useSubmit()
  const listings = s.listings.filter(
    (l: any) => own(l) && (a.id ? l.id === a.listingId : l.status !== 'archived'),
  )
  return (
    <Drawer title={a.id ? 'Edit ' + a.code : 'Add unit'} eyebrow="Fleet" onClose={onClose}>
      {!listings.length ? (
        <Empty title="Create a listing before adding equipment">
          <Link to="/ops/listings" className="op-btn">
            Go to listings
          </Link>
        </Empty>
      ) : (
        <Controls.Form
          className="op-stack"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            run(
              'unit',
              {
                ...Object.fromEntries(f),
                id: a.id,
                version: a.version,
                hours: Number(f.get('hours')),
                fuel: Number(f.get('fuel')),
                serviceAt: Number(f.get('serviceAt')),
              },
              onClose,
            )
          }}
        >
          <Select label="Listing" name="listingId" required defaultValue={a.listingId}>
            {listings.map((v: any) => (
              <option key={v.id} value={v.id}>
                {v.title} · {v.model}
              </option>
            ))}
          </Select>
          <div className="op-grid">
            <Field label="Asset code" required name="code" defaultValue={a.code} />
            <Field label="Serial" required name="serial" defaultValue={a.serial} />
            <Field
              label="Meter hours"
              required
              type="number"
              min="0"
              step="0.1"
              name="hours"
              defaultValue={a.hours ?? 0}
            />
            <Field
              label="Fuel (%)"
              required
              type="number"
              min="0"
              max="100"
              name="fuel"
              defaultValue={a.fuel ?? 100}
            />
            <Field
              label="Next service (h)"
              required
              type="number"
              min="0"
              name="serviceAt"
              defaultValue={a.serviceAt ?? 400}
            />
            <Select label="Status" name="status" defaultValue={a.status}>
              {['active', 'service', 'retired'].map((v) => (
                <option value={v} key={v}>
                  {words(v)}
                </option>
              ))}
            </Select>
          </div>
          <Field label="Condition" required name="condition" defaultValue={a.condition || 'Good'} />
          {a.id && me.role === 'owner' && <Field label="Meter correction reason (if needed)" name="reason" />}
          {error}
          <button className="op-btn green" disabled={busy}>
            Save unit
          </button>
        </Controls.Form>
      )}
    </Drawer>
  )
}
export function Fleet() {
  const { s, own, listing, branch } = useOps()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<any>()
  const [service, setService] = useState('')
  const rows = s.units.filter(
    (a: any) =>
      own(a) && searchMatches(q, a.code, a.serial, listing(a.listingId)?.title, branch(a.branchId)?.name),
  )
  return (
    <Sheet
      title={rows.length + ' assets'}
      actions={
        <div className="op-row">
          <Search value={q} onChange={setQ} placeholder="Serial, title or yard" />
          <button className="op-btn green" onClick={() => setEdit({})}>
            <Plus size={16} />
            Add unit
          </button>
        </div>
      }
    >
      <Table
        labels={['Asset', 'Listing', 'Branch', 'Meter / fuel', 'Condition', 'Status', 'Actions']}
        empty={!rows.length}
      >
        {rows.map((a: any) => (
          <tr key={a.id}>
            <td>
              <button className="op-link" onClick={() => setEdit(a)}>
                {a.code}
              </button>
              <small>{a.serial}</small>
            </td>
            <td>{listing(a.listingId)?.model}</td>
            <td>{branch(a.branchId)?.name}</td>
            <td>
              {a.hours} h · {a.fuel}%<small>Service at {a.serviceAt} h</small>
            </td>
            <td>{a.condition}</td>
            <td>
              <Status value={a.status} />
            </td>
            <td>
              <div className="op-row">
                <button className="op-icon" aria-label={'Edit ' + a.code} onClick={() => setEdit(a)}>
                  <Pencil size={15} />
                </button>
                {a.status !== 'retired' && (
                  <button className="op-link" onClick={() => setService(a.id)}>
                    Schedule service
                  </button>
                )}
              </div>
            </td>
          </tr>
        ))}
      </Table>
      {edit && <UnitForm a={edit} onClose={() => setEdit(null)} />}
      {service && <MaintenanceForm unitId={service} onClose={() => setService('')} />}
    </Sheet>
  )
}

function BranchForm({ b, onClose }: { b: any; onClose: () => void }) {
  const { s } = useOps()
  const { run, busy, error } = useSubmit()
  return (
    <Drawer title={b.id ? 'Edit branch' : 'Add branch'} onClose={onClose} small>
      <Controls.Form
        className="op-stack"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          run(
            'branch',
            {
              id: b.id,
              version: b.version,
              name: f.get('name'),
              address: f.get('address'),
              lat: Number(f.get('lat')),
              lng: Number(f.get('lng')),
              open: Number(f.get('open')),
              close: Number(f.get('close')),
              closed: String(f.get('closed'))
                .split(',')
                .map((v) => v.trim())
                .filter(Boolean),
            },
            onClose,
          )
        }}
      >
        <Field label="Branch name" name="name" required defaultValue={b.name} />
        <Field label="Address" name="address" required defaultValue={b.address} />
        <div className="op-grid">
          <Field
            label="Latitude"
            type="number"
            step="any"
            name="lat"
            required
            defaultValue={b.lat ?? 30.25}
          />
          <Field
            label="Longitude"
            type="number"
            step="any"
            name="lng"
            required
            defaultValue={b.lng ?? -97.7}
          />
          <Field
            label="Open hour (CT)"
            type="number"
            min="0"
            max="23"
            name="open"
            required
            defaultValue={b.open ?? 7}
          />
          <Field
            label="Close hour (CT)"
            type="number"
            min="1"
            max="24"
            name="close"
            required
            defaultValue={b.close ?? 18}
          />
        </div>
        <Controls.ClosedDates initial={b.closed} reference={local(s.now).toISODate()} />
        {error}
        <button className="op-btn green" disabled={busy}>
          Save branch
        </button>
      </Controls.Form>
    </Drawer>
  )
}
export function Company() {
  const { s, vendor, me, own } = useOps()
  const v = vendor(me.vendorId)
  const [edit, setEdit] = useState<any>()
  const [logo, setLogo] = useState<string[]>(v.logo ? [v.logo] : [])
  const [docs, setDocs] = useState<string[]>(v.document ? [v.document] : [])
  const { run, busy, error } = useSubmit()
  return (
    <div className="op-split">
      <Sheet title="Company profile" actions={<Status value={v.status} />}>
        <Controls.Form
          className="op-stack padded"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            run(
              'vendor',
              {
                ...Object.fromEntries(f),
                version: v.version,
                logo: logo[0] || null,
                document: docs[0],
                radius: Number(f.get('radius')),
                delivery: amount(f.get('delivery')),
                capacity: Number(f.get('capacity')),
              },
              undefined,
              'Company details saved.',
            )
          }}
        >
          {v.reason && <Note>{v.reason}</Note>}
          <Field label="Business name" name="name" required defaultValue={v.name} />
          <label className="op-field">
            Company description
            <textarea rows={3} name="description" required defaultValue={v.description} />
          </label>
          <div className="op-grid">
            <Field
              label="Delivery radius (mi)"
              type="number"
              name="radius"
              min={1}
              required
              defaultValue={v.radius}
            />
            <Field
              label="Price per trip ($)"
              type="number"
              name="delivery"
              step="0.01"
              min={0}
              required
              defaultValue={v.delivery / 100}
            />
            <Field
              label="Trips per hour"
              type="number"
              name="capacity"
              min={1}
              required
              defaultValue={v.capacity}
            />
          </div>
          <label className="op-field">
            Rental policy · v{v.policyVersion}
            <textarea name="terms" rows={4} defaultValue={v.terms} required />
            <small>
              Terms for new bookings only. The demo refund rule is fixed at 24 hours with a late charge of
              half the base rent.
            </small>
          </label>
          <Photos label="Business logo" limit={1} photos={logo} setPhotos={setLogo} />
          <Photos label="Sample verification" limit={1} photos={docs} setPhotos={setDocs} />
          {error}
          <button className="op-btn green" disabled={busy || !docs.length}>
            {['changes', 'rejected'].includes(v.status) ? 'Save & resubmit' : 'Save changes'}
          </button>
        </Controls.Form>
      </Sheet>
      <Sheet
        title="Branches"
        actions={
          <button className="op-link" onClick={() => setEdit({})}>
            <Plus size={15} />
            Add branch
          </button>
        }
      >
        {s.branches.filter(own).map((b: any) => (
          <div className="op-doc" key={b.id}>
            <div>
              <b>{b.name}</b>
              <small>{b.address}</small>
              <small>
                {b.open}:00 – {b.close}:00 CT
              </small>
            </div>
            <button className="op-icon" aria-label={'Edit ' + b.name} onClick={() => setEdit(b)}>
              <Pencil size={16} />
            </button>
          </div>
        ))}
        {edit && <BranchForm b={edit} onClose={() => setEdit(null)} />}
      </Sheet>
    </div>
  )
}

function StaffForm({ staff, onClose }: { staff: any; onClose: () => void }) {
  const { s, own } = useOps()
  const { run, busy, error } = useSubmit()
  const [link, setLink] = useState('')
  return (
    <Drawer title={staff.id ? 'Edit access' : 'Invite staff'} onClose={onClose} small>
      {link ? (
        <Note>
          Invitation created in the local simulator.{' '}
          <Link className="op-link" to={link}>
            Open invitation
          </Link>
        </Note>
      ) : (
        <Controls.Form
          className="op-stack"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            const branchIds = f.getAll('branch')
            if (staff.id)
              run(
                'staff',
                {
                  id: staff.id,
                  version: staff.version,
                  active: f.has('active'),
                  branchIds,
                  reason: f.get('reason'),
                },
                onClose,
              )
            else
              run(
                'inviteStaff',
                { name: f.get('name'), email: f.get('email'), role: f.get('role'), branchIds },
                (result) => {
                  if (result.url) setLink(result.url)
                  else onClose()
                },
              )
          }}
        >
          {staff.id ? (
            <>
              <strong>
                {staff.name} · {userRole(staff.role)}
              </strong>
              <label className="op-check">
                <input name="active" type="checkbox" defaultChecked={staff.active} />
                Account active
              </label>
              <Note>
                Clearing account access prevents this person from signing in. Their history is retained.
              </Note>
              <Field label="Reason" name="reason" required />
            </>
          ) : (
            <>
              <Field label="Full name" name="name" required />
              <Field label="Local email" type="email" name="email" required />
              <Select label="Role" name="role">
                <option value="fleet">Fleet manager</option>
                <option value="driver">Driver</option>
              </Select>
            </>
          )}
          <div className="op-stack tight">
            <b>Branch access</b>
            <small>Leave all unchecked for access to every branch.</small>
            {s.branches.filter(own).map((b: any) => (
              <label className="op-check" key={b.id}>
                <input
                  type="checkbox"
                  name="branch"
                  value={b.id}
                  defaultChecked={staff.branchIds?.includes(b.id)}
                />
                {b.name}
              </label>
            ))}
          </div>
          {error}
          <button className="op-btn green" disabled={busy}>
            {staff.id ? 'Apply changes' : 'Create invitation'}
          </button>
        </Controls.Form>
      )}
    </Drawer>
  )
}
export function Users() {
  const { s, me, own, branch, vendor } = useOps()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<any>()
  const admin = me.role === 'admin'
  const rows = s.users.filter((a: any) => own(a) && searchMatches(q, a.name, a.email, a.role))
  return (
    <Sheet
      title={admin ? 'Accounts' : 'Team members'}
      actions={
        <div className="op-row">
          <Search value={q} onChange={setQ} placeholder="Name, email or role" />
          {!admin && (
            <button className="op-btn green" onClick={() => setEdit({})}>
              <Plus size={15} />
              Invite staff
            </button>
          )}
        </div>
      }
    >
      <Table
        labels={['Name', 'Role', admin ? 'Company' : 'Branches', 'Status', 'Access']}
        empty={!rows.length}
      >
        {rows.map((a: any) => (
          <tr key={a.id}>
            <td>
              {a.name}
              <small>{a.email}</small>
            </td>
            <td>{userRole(a.role)}</td>
            <td>
              {admin
                ? vendor(a.vendorId)?.name || '—'
                : a.branchIds?.length
                  ? a.branchIds.map((id: string) => branch(id)?.name).join(', ')
                  : 'All branches'}
            </td>
            <td>
              <Status value={a.active ? 'active' : 'inactive'} />
            </td>
            <td>
              {admin
                ? a.role !== 'admin' && (
                    <Confirm
                      label={a.active ? 'Deactivate' : 'Reactivate'}
                      action="userStatus"
                      payload={{ id: a.id, version: a.version, active: !a.active }}
                      message={
                        a.active
                          ? 'Block sign-in for ' +
                            a.name +
                            ' and end their access. Historical records remain intact.'
                          : 'Restore sign-in for ' + a.name + '.'
                      }
                    />
                  )
                : ['fleet', 'driver'].includes(a.role) && (
                    <button className="op-link" onClick={() => setEdit(a)}>
                      Edit access
                    </button>
                  )}
            </td>
          </tr>
        ))}
      </Table>
      {edit && <StaffForm staff={edit} onClose={() => setEdit(null)} />}
    </Sheet>
  )
}
export function Vendors() {
  const { s } = useOps()
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState('')
  const v = s.vendors.find((a: any) => a.id === selected)
  const rows = s.vendors
    .filter((a: any) => searchMatches(q, a.name, a.status))
    .sort((a: any, b: any) => Number(b.status === 'submitted') - Number(a.status === 'submitted'))
  return (
    <Sheet
      title="Vendor applications"
      actions={<Search value={q} onChange={setQ} placeholder="Company or status" />}
    >
      <Table labels={['Company', 'Branches', 'Service radius', 'Status', 'Action']} empty={!rows.length}>
        {rows.map((a: any) => (
          <tr key={a.id}>
            <td>
              <b>{a.name}</b>
            </td>
            <td>{s.branches.filter((b: any) => b.vendorId === a.id).length}</td>
            <td>{a.radius} mi</td>
            <td>
              <Status value={a.status} />
            </td>
            <td>
              <button className="op-btn" onClick={() => setSelected(a.id)}>
                Review
                <ChevronRight size={14} />
              </button>
            </td>
          </tr>
        ))}
      </Table>
      {v && (
        <Drawer title={v.name} eyebrow={words(v.status)} onClose={() => setSelected('')}>
          <div className="op-stack">
            <p>{v.description}</p>
            <KV k="Delivery">
              {money(v.delivery)} · {v.radius} mi
            </KV>
            <KV k="Capacity">{v.capacity} trips/hour</KV>
            <Note>{v.terms}</Note>
            {s.branches
              .filter((b: any) => b.vendorId === v.id)
              .map((b: any) => (
                <KV key={b.id} k={b.name}>
                  {b.address}
                </KV>
              ))}
            {v.document && (
              <a className="op-link" href={v.document} target="_blank" rel="noreferrer">
                View verification sample
                <ArrowUpRight size={16} />
              </a>
            )}
            {v.reason && <p>{v.reason}</p>}
            <div className="op-row rc-vendor-actions">
              {[
                ['approved', 'Approve'],
                ['changes', 'Request changes'],
                ['rejected', 'Reject'],
                ['suspended', 'Suspend'],
              ]
                .filter(([status]) => v.status !== status)
                .map(([status, label]) => (
                  <Confirm
                    key={status}
                    label={label}
                    action="vendorStatus"
                    buttonClass={'op-btn ' + (status === 'approved' ? 'green' : '')}
                    tone={status === 'suspended' ? 'danger' : ''}
                    payload={{ id: v.id, version: v.version, status }}
                    message={
                      status === 'approved'
                        ? 'Publish all approved offers from this company.'
                        : 'Prevent new sales for this company. Existing rentals and settlements will remain available.'
                    }
                    done={() => setSelected('')}
                  />
                ))}
            </div>
          </div>
        </Drawer>
      )}
    </Sheet>
  )
}
export function Platform() {
  const { s } = useOps()
  const { run, error, busy } = useSubmit()
  const [name, setName] = useState('')
  const [commission, setCommission] = useState(String(s.commission))
  return (
    <div className="op-columns">
      <Sheet title="Platform commission">
        <div className="op-stack padded">
          <Note>Current rate · {s.commission}% of base rental. Existing price snapshots stay unchanged.</Note>
          <Field
            label="New percentage"
            type="number"
            min={0}
            max={100}
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
          />
          <Confirm
            label="Change commission"
            action="commission"
            payload={{ commission: Number(commission) }}
            message={'Set the fee for future quotes to ' + Number(commission) + '% of base rental?'}
            buttonClass="op-btn green"
          />
        </div>
      </Sheet>
      <Sheet title="Equipment categories">
        <Controls.Form
          className="op-row padded"
          onSubmit={(e) => {
            e.preventDefault()
            run('category', { name }, () => setName(''))
          }}
        >
          <input
            className="op-select"
            aria-label="Category name"
            required
            placeholder="Category name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="op-btn green" disabled={busy}>
            Add category
          </button>
        </Controls.Form>
        {error}
        {s.categories.map((c: string) => (
          <div className="op-doc" key={c}>
            {c}
            {s.listings.some((l: any) => l.category === c) ? (
              <small>In use</small>
            ) : (
              <Confirm
                label="Remove"
                action="category"
                payload={{ name: c, remove: true }}
                requireReason={false}
                message={'Remove ' + c + ' from available categories?'}
              />
            )}
          </div>
        ))}
      </Sheet>
    </div>
  )
}
