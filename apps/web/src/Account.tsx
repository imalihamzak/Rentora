import * as Controls from './controls.js'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  Eye,
  EyeOff,
  FileCheck2,
  HandCoins,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { destination, roleNames, safeLocalPath, useApp } from './api'
import { Initials, Modal, Notice, Spinner, useJob } from './ui'
import { Equipment } from './Equipment'

const fields: Record<string, [string, string]> = {
  login: ['Sign in', 'Access your equipment, rentals and conversations.'],
  signup: ['Create an account', 'Use fictional details for this interactive workspace.'],
  forgot: ['Reset your password', 'Enter your email to receive a local reset link.'],
  reset: ['Set a new password', 'Choose a new password, then sign in again.'],
  staff: ['Join the team', 'Choose a password to activate your staff invitation.'],
  verify: ['Verify your email', 'Confirm this address for your Rentora account.'],
  join: ['Join a demo', 'This switches this browser to a shared workspace. Your current session will end.'],
}
export function Auth({ page }: { page: string }) {
  const { s, act, toast } = useApp(),
    navigate = useNavigate(),
    [params] = useSearchParams()
  const { run, pending, error } = useJob()
  const [visible, show] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const kind =
    page === 'invite' ? (params.has('staff') ? 'staff' : params.has('verify') ? 'verify' : 'join') : page
  const [title, desc] = fields[kind]
  const token = params.get('staff') || params.get('verify') || params.get('token') || ''
  const emailRequired = ['login', 'signup', 'forgot'].includes(kind)
  const passwordRequired = ['login', 'signup', 'staff', 'reset'].includes(kind)
  const signup = kind === 'signup',
    next = params.get('next'),
    login = kind === 'login'
  const nextQuery = next ? '?next=' + encodeURIComponent(safeLocalPath(next)) : ''
  const schema = z.object({
    name: signup ? z.string().trim().min(2, 'Enter your name').max(80) : z.string().optional(),
    email: emailRequired
      ? z.string().trim().email('Enter a valid email address').max(160)
      : z.string().optional(),
    password: passwordRequired
      ? z
          .string()
          .min(login ? 1 : 10, login ? 'Enter your password' : 'Use at least 10 characters')
          .max(72)
      : z.string().optional(),
    role: z.enum(['owner', 'renter']).optional(),
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { role: params.get('role') === 'owner' || next === '/onboard' ? 'owner' : 'renter' },
  })
  const submit = handleSubmit((values) =>
    run(async () => {
      const actions: Record<string, string> = {
        login: 'login',
        signup: 'signup',
        verify: 'verify',
        join: 'join',
        staff: 'acceptInvite',
        forgot: 'forgot',
        reset: 'resetPassword',
      }
      const payload = signup
        ? values
        : emailRequired
          ? { email: values.email, password: values.password }
          : { token, password: values.password }
      const result = await act(actions[kind], payload)
      if (kind === 'forgot') {
        setSent(result.url || '')
        return
      }
      if (kind === 'reset') {
        toast('Password saved. Sign in with your new password.')
        navigate('/login', { replace: true })
        return
      }
      if (kind === 'verify') {
        toast('Email verified.')
        navigate(s.me ? '/profile' : '/login', { replace: true })
        return
      }
      const user = result.user
      if (!user) {
        navigate('/login' + nextQuery, { replace: true })
        toast('Account ready. Sign in to continue.')
        return
      }
      if (signup && result.url) toast('Account created. Open the local inbox to verify your email.')
      const home = destination(user)
      navigate(user.role === 'renter' ? safeLocalPath(next, home) : home, { replace: true })
    }),
  )
  const badToken = !emailRequired && !token
  const featured = s.listings.find((l: any) => l.id === 'mini-excavator')
  return (
    <main className="rt-wrap rt-auth">
      <section className="rt-auth-copy">
        <span className="rt-kicker">Rentora / Austin, TX</span>
        <h2>
          Plan the hire.
          <br />
          Keep the job moving.
        </h2>
        {featured && <Equipment listing={featured} className="rt-auth-art" />}
        <p>Compare availability, schedule pickup and follow every handover in one place.</p>
      </section>
      <section className="rt-auth-form">
        <h1>{title}</h1>
        <p className="rt-subtle">{desc}</p>
        {badToken ? (
          <Notice error>This link is incomplete. Open the original invitation in your inbox.</Notice>
        ) : sent !== null ? (
          <>
            <Notice>Check the local inbox for a message if the address matches an active account.</Notice>
            {sent && (
              <Link className="btn solid" to={safeLocalPath(sent)}>
                Open local reset link <ArrowRight size={16} />
              </Link>
            )}
            <Link className="btn" to="/inbox">
              Local inbox
            </Link>
          </>
        ) : (
          <Controls.Form className="rt-stack" onSubmit={submit} noValidate>
            {signup && (
              <>
                <label className="field">
                  Account type
                  <Controls.Select aria-label="Account type" {...register('role')}>
                    <option value="renter">Renter</option>
                    <option value="owner">Vendor owner</option>
                  </Controls.Select>
                </label>
                <label className="field">
                  Full name
                  <input autoComplete="name" {...register('name')} aria-invalid={!!errors.name} />
                  {errors.name && (
                    <span className="rt-form-error" role="alert">
                      {errors.name.message}
                    </span>
                  )}
                </label>
              </>
            )}
            {emailRequired && (
              <label className="field">
                Email
                <input
                  autoComplete="email"
                  type="email"
                  placeholder="you@example.test"
                  {...register('email')}
                  aria-invalid={!!errors.email}
                />
                {errors.email && (
                  <span className="rt-form-error" role="alert">
                    {errors.email.message}
                  </span>
                )}
              </label>
            )}
            {passwordRequired && (
              <div className="field">
                <label htmlFor="rt-password">
                  {login ? 'Password' : signup ? 'Create password' : 'New password'}
                </label>
                <div className="rt-password">
                  <input
                    id="rt-password"
                    autoComplete={login ? 'current-password' : 'new-password'}
                    type={visible ? 'text' : 'password'}
                    {...register('password')}
                    aria-invalid={!!errors.password}
                  />
                  <button
                    type="button"
                    aria-label={visible ? 'Hide password' : 'Show password'}
                    onClick={() => show(!visible)}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {errors.password ? (
                  <span role="alert" className="rt-form-error">
                    {errors.password.message}
                  </span>
                ) : (
                  !login && <small>Use at least 10 characters.</small>
                )}
              </div>
            )}
            {login && (
              <Link className="rt-link" to="/forgot">
                Forgot password?
              </Link>
            )}
            {error && <Notice error>{error}</Notice>}
            <button disabled={pending} className="btn solid">
              {pending ? <Spinner /> : null}
              {kind === 'forgot' ? 'Send reset link' : title}
              <ArrowRight size={16} />
            </button>
          </Controls.Form>
        )}
        {login ? (
          <>
            <span className="rt-subtle">
              New to Rentora?{' '}
              <Link className="rt-link" to={'/signup' + nextQuery}>
                Create an account
              </Link>
            </span>
            {s.demo && (
              <Link className="btn" to={'/demo' + nextQuery}>
                Use a demo account
              </Link>
            )}
          </>
        ) : (
          <Link className="rt-link" to={'/login' + nextQuery}>
            Back to sign in
          </Link>
        )}
      </section>
    </main>
  )
}

export function Profile() {
  const { s, act, toast } = useApp(),
    navigate = useNavigate()
  const me = s.me
  const [addresses, setAddresses] = useState<string[]>(me.addresses?.length ? me.addresses : [''])
  const [danger, setDanger] = useState(false)
  const { run, pending, error } = useJob()
  return (
    <main className="rt-wrap rt-settings">
      <div className="rt-section-head">
        <div>
          <h1>Profile & preferences</h1>
          <p>Manage account details, saved locations and alerts.</p>
        </div>
      </div>
      <div className="rt-settings-grid">
        <aside className="rt-stack">
          <div className="rt-box">
            <Initials name={me.name} />
            <div>
              <h3>{me.name}</h3>
              <p className="rt-subtle">{me.email}</p>
            </div>
            <span>{roleNames[me.role]}</span>
            {me.verified ? (
              <span className="rt-link">
                <BadgeCheck size={16} />
                Verified email
              </span>
            ) : (
              <Link className="rt-link" to="/inbox">
                Open verification inbox
              </Link>
            )}
          </div>
          <div className="rt-box">
            <h3>Account access</h3>
            <Link to="/forgot" className="rt-link">
              Reset password <ArrowRight size={15} />
            </Link>
            <button className="rt-link rt-red" onClick={() => setDanger(true)}>
              Deactivate account
            </button>
          </div>
        </aside>
        <Controls.Form
          className="rt-box"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            void run(async () => {
              await act('profile', {
                name: data.get('name'),
                phone: data.get('phone'),
                addresses: addresses.map((a) => a.trim()).filter(Boolean),
                prefs: { email: data.has('email'), sms: data.has('sms') },
              })
              toast('Profile updated.')
            })
          }}
        >
          <h2>Personal details</h2>
          <div className="rt-grid-2">
            <label className="field">
              Full name
              <input required name="name" minLength={2} maxLength={80} defaultValue={me.name} />
            </label>
            <label className="field">
              Sample phone
              <input
                name="phone"
                type="tel"
                maxLength={30}
                placeholder="512 555 0124"
                defaultValue={me.phone}
              />
            </label>
          </div>
          <h3>Saved addresses</h3>
          {addresses.map((address, i) => (
            <div className="rt-address" key={i}>
              <MapPin size={18} />
              <input
                className="rt-input"
                value={address}
                aria-label={`Address ${i + 1}`}
                maxLength={160}
                placeholder="122 Barton Springs Rd, Austin, TX"
                onChange={(e) => setAddresses(addresses.map((a, n) => (n === i ? e.target.value : a)))}
              />
              <button
                className="icon-btn"
                type="button"
                aria-label={`Remove address ${i + 1}`}
                onClick={() => setAddresses(addresses.filter((_, n) => n !== i))}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
          {addresses.length < 8 && (
            <button type="button" className="rt-link" onClick={() => setAddresses([...addresses, ''])}>
              <Plus size={16} />
              Add address
            </button>
          )}
          <h3>Notifications</h3>
          <p className="rt-subtle">Preview delivery updates and account activity in your local inbox.</p>
          <label className="rt-check">
            <input type="checkbox" name="email" defaultChecked={me.prefs?.email} />
            Email previews
          </label>
          <label className="rt-check">
            <input type="checkbox" name="sms" defaultChecked={me.prefs?.sms} />
            SMS previews
          </label>
          {error && !danger && <Notice error>{error}</Notice>}
          <div>
            <button className="btn solid" disabled={pending}>
              {pending ? <Spinner /> : <Check size={17} />}Save changes
            </button>
          </div>
        </Controls.Form>
      </div>
      {danger && (
        <Modal title="Deactivate your account?" close={() => setDanger(false)}>
          <p>You will lose access to this account. Past rentals and financial records will be retained.</p>
          <Controls.Form
            className="rt-stack"
            onSubmit={(e) => {
              e.preventDefault()
              const password = new FormData(e.currentTarget).get('password')
              void run(async () => {
                await act('deactivate', { password })
                navigate('/', { replace: true })
              })
            }}
          >
            <label className="field">
              Confirm password
              <input name="password" required type="password" autoComplete="current-password" />
            </label>
            {error && <Notice error>{error}</Notice>}
            <div className="rt-row rt-end">
              <button type="button" onClick={() => setDanger(false)} className="btn">
                Cancel
              </button>
              <button className="btn danger" disabled={pending}>
                Deactivate
              </button>
            </div>
          </Controls.Form>
        </Modal>
      )}
    </main>
  )
}

function CompanyImage({
  title,
  defaultURL,
  sample,
  name,
}: {
  title: string
  defaultURL?: string
  sample: string
  name: string
}) {
  const { upload, s } = useApp()
  const [value, setValue] = useState(defaultURL || '')
  const [progress, setProgress] = useState(0)
  const { pending, error, run } = useJob()
  return (
    <div className="rt-company-image">
      <strong>{title}</strong>
      <p className="rt-subtle">Use a fictional image only.</p>
      <input type="hidden" name={name} value={value} />
      {value ? (
        <div className="rt-row">
          <img src={value} alt={title} />
          <button type="button" className="btn small" onClick={() => setValue('')}>
            <X size={15} />
            Remove
          </button>
        </div>
      ) : (
        <>
          <Controls.FileChoice
            type="file"
            aria-label={title}
            accept="image/png,image/jpeg,image/webp"
            disabled={pending}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file)
                void run(async () => {
                  setProgress(0)
                  setValue(await upload(file, setProgress))
                })
            }}
          />
          {pending ? (
            <progress max="100" value={progress} />
          ) : (
            s.demo && (
              <button type="button" className="rt-link" onClick={() => setValue(sample)}>
                <FileCheck2 size={16} />
                Use sample
              </button>
            )
          )}
        </>
      )}
      {error && <Notice error>{error}</Notice>}
    </div>
  )
}
export function Onboard() {
  const { s, act, toast } = useApp(),
    navigate = useNavigate()
  const { run, pending, error } = useJob()
  const v = s.vendors.find((v: any) => v.id === s.me?.vendorId)
  const branch = s.branches.find((b: any) => b.vendorId === v?.id)
  if (!s.me || s.me.role !== 'owner')
    return (
      <main className="rt-wrap rt-onboard">
        <span className="rt-kicker">Rentora for suppliers</span>
        <h1>List your equipment in Austin</h1>
        <p className="rt-subtle">
          Run a rental yard from one console, from available inventory to final settlement.
        </p>
        <div className="rt-grid-3">
          {[
            [Building2, 'Register a company', 'Set your branch hours, delivery radius and rental terms.'],
            [
              ShieldCheck,
              'Submit for review',
              'Use a sample verification file. A platform admin reviews your application.',
            ],
            [
              HandCoins,
              'Manage each hire',
              'Publish approved listings, schedule your fleet and track settlements.',
            ],
          ].map(([Icon, title, body]: any) => (
            <section className="rt-box" key={title}>
              <Icon size={24} />
              <h3>{title}</h3>
              <p className="rt-subtle">{body}</p>
            </section>
          ))}
        </div>
        <div className="rt-row">
          <Link className="btn primary" to="/signup?role=owner&next=/onboard">
            Create vendor account <ArrowRight size={16} />
          </Link>
          <Link className="btn" to="/login">
            Vendor sign in
          </Link>
        </div>
      </main>
    )
  if (v && ['approved', 'suspended', 'submitted'].includes(v.status))
    return (
      <main className="rt-wrap rt-onboard">
        <span className="rt-kicker">Vendor application</span>
        <h1>{v.name}</h1>
        <p>
          {v.status === 'submitted'
            ? 'Submitted for platform review. You can now set up your inventory in the vendor console.'
            : v.status === 'suspended'
              ? 'New rentals are paused for this company.'
              : 'Your company is approved.'}
        </p>
        {v.reason && <p>{v.reason}</p>}
        <div>
          <Link className="btn solid" to="/ops/overview">
            Open vendor console <ArrowRight size={16} />
          </Link>
        </div>
      </main>
    )
  const defaults = s.demo
  return (
    <main className="rt-wrap rt-onboard">
      <h1>{v ? 'Update your application' : 'Register a rental company'}</h1>
      <p className="rt-subtle">
        Start with one branch. Once submitted, add branches and inventory in your console.
      </p>
      {v?.reason && <Notice error>{v.reason}</Notice>}
      <Controls.Form
        className="rt-box"
        onSubmit={(e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          void run(async () => {
            if (!data.get('logo') || !data.get('document'))
              throw new Error('Provide a logo and a verification sample.')
            await act('onboard', {
              ...Object.fromEntries(data),
              radius: Number(data.get('radius')),
              open: Number(data.get('open')),
              close: Number(data.get('close')),
            })
            toast('Company submitted for review.')
            navigate('/ops/overview')
          })
        }}
      >
        <label className="field">
          Business name
          <input name="name" maxLength={80} minLength={3} required defaultValue={v?.name} />
        </label>
        <label className="field">
          Company description
          <textarea
            name="description"
            required
            maxLength={600}
            defaultValue={
              v?.description || (defaults ? 'Local construction equipment for Austin job sites.' : '')
            }
          />
        </label>
        <label className="field">
          Yard address
          <input
            name="address"
            required
            maxLength={160}
            defaultValue={branch?.address || (defaults ? '150 Field Road, Austin, TX' : '')}
          />
        </label>
        <div className="rt-grid-3">
          <label className="field">
            Radius in miles
            <input type="number" name="radius" min={1} max={100} defaultValue={v?.radius || 25} required />
          </label>
          <label className="field">
            Opening hour (CT)
            <Controls.Input
              label="Opening hour (CT)"
              type="number"
              min={0}
              max={23}
              name="open"
              defaultValue={branch?.open ?? 7}
              required
            />
          </label>
          <label className="field">
            Closing hour (CT)
            <Controls.Input
              label="Closing hour (CT)"
              type="number"
              min={1}
              max={23}
              name="close"
              defaultValue={branch?.close ?? 18}
              required
            />
          </label>
        </div>
        <label className="field">
          Rental terms
          <textarea
            name="terms"
            required
            maxLength={1500}
            defaultValue={
              v?.terms || (defaults ? 'Inspect equipment before use and return with a full fuel tank.' : '')
            }
          />
        </label>
        <div className="rt-grid-2">
          <CompanyImage title="Company logo" name="logo" sample="/api/v1/sample/1.svg" defaultURL={v?.logo} />
          <CompanyImage
            title="Verification sample"
            name="document"
            sample="/api/v1/sample/2.svg"
            defaultURL={v?.document}
          />
        </div>
        {error && <Notice error>{error}</Notice>}
        <div>
          <button className="btn solid" disabled={pending}>
            {pending ? <Spinner /> : <Upload size={16} />}Submit for review
          </button>
        </div>
      </Controls.Form>
    </main>
  )
}

export function Help({ page }: { page: string }) {
  const { s } = useApp()
  const copy: Record<string, [string, [string, string][]]> = {
    help: [
      'How Rentora works',
      [
        [
          'Find the right machine',
          'Choose your Austin site and an hourly start and return time. Compare up to three machines. Availability includes preparation and turnaround.',
        ],
        [
          'Reserve your dates',
          'Add equipment to your basket. Each supplier gets a separate checkout. A ten-minute hold protects your selected equipment while you review the quote.',
        ],
        [
          'Arrange the handover',
          'For delivery, share instructions with the driver. For pickup, meet the yard team. Show your booking code only at handover and confirm that you received the equipment.',
        ],
        [
          'Close your rental',
          'Check the return inspection and release of the deposit. Open the booking to review your receipt, contest a claim or contact support.',
        ],
      ],
    ],
    terms: [
      'Sample rental terms',
      [
        [
          'Equipment and timing',
          'Check your supplier’s terms and your rental agreement for machine requirements, site access, cancellation deadlines and return times. All times use Austin local time.',
        ],
        [
          'Charges and holds',
          'The rental payment and refundable deposit hold are recorded separately. A clean inspection releases the hold. Any proposed damage claim can be challenged before final adjustment.',
        ],
        [
          'Changes',
          'Changes depend on available inventory. Review the updated price before confirming. The cancellation screen shows the exact refund before submission.',
        ],
      ],
    ],
    privacy: [
      'Privacy in this demonstration',
      [
        [
          'Use fictional data',
          'This local app stores account details and rental history to make the demonstration work. Avoid real account credentials, payment details and identity documents.',
        ],
        [
          'Who can see your records',
          'Staff access depends on their role, company and assignments. Anyone invited into a shared demo may have access to its sample identities. Use only synthetic files and messages.',
        ],
        [
          'Local services',
          'The app uses a session cookie. Payment events and email and SMS delivery are simulated locally. Resetting a demo replaces data for that workspace.',
        ],
      ],
    ],
  }
  const [title, sections] = copy[page]
  return (
    <main className="rt-wrap rt-onboard">
      <h1>{title}</h1>
      <div className="rt-box rt-help">
        {sections.map(([heading, text]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{text}</p>
          </section>
        ))}
      </div>
      <div className="rt-row">
        <Link className="btn solid" to="/search">
          Browse equipment
        </Link>
        {s.demo && (
          <Link className="btn" to="/demo">
            Try a rental
          </Link>
        )}
      </div>
    </main>
  )
}
