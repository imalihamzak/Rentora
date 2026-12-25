import * as Controls from './controls.js'
import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, CheckCircle2, CloudOff, RotateCcw, X } from 'lucide-react'
import { api, AppContext, destination, uploadFile, useApp } from './api'
import { Brand, Empty } from './ui'
import { Header, Footer } from './Header'
import { Demo, DemoBar, Guide } from './Demo'
import { Auth, Onboard, Profile, Help } from './Account'
import { Messages, Notifications } from './Messages'
import Ops from './Ops'
import Store from './Store'

const queryKey = ['session']
const identityChange = new Set([
  'switch',
  'login',
  'logout',
  'reset',
  'join',
  'signup',
  'deactivate',
  'acceptInvite',
  'resetPassword',
])
const titles: Record<string, string> = {
  demo: 'Interactive demo',
  login: 'Sign in',
  signup: 'Get started',
  forgot: 'Forgot password',
  reset: 'Reset password',
  invite: 'Your invitation',
  profile: 'Profile',
  onboard: 'List equipment',
  messages: 'Messages',
  inbox: 'Demo inbox',
  notifications: 'Notifications',
  search: 'Find equipment',
  equipment: 'Equipment',
  favorites: 'Saved equipment',
  compare: 'Compare equipment',
  cart: 'Basket',
  bookings: 'Rentals',
  checkout: 'Checkout',
  ops: 'Console',
  terms: 'Sample terms',
  privacy: 'Privacy',
  help: 'Help',
}
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="rt-status">
        <CircleAlert size={28} />
        <h1>We couldn’t show this screen</h1>
        <p>Reload to reconnect. Check your rentals before retrying a payment.</p>
        <button className="btn solid" onClick={() => location.reload()}>
          Reload
        </button>
        <Link to="/" className="rt-link">
          Go home
        </Link>
      </main>
    )
  }
}

function Layout() {
  const { s } = useApp()
  const { pathname, search, hash } = useLocation()
  const me = s.me
  const home = destination(me)
  const loggedOut = <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  const ops = pathname.startsWith('/ops')
  useEffect(() => {
    document.title = 'Rentora · ' + (titles[pathname.split('/')[1]] || 'Equipment rentals in Austin')
    if (hash) {
      requestAnimationFrame(() => document.getElementById(hash.substring(1))?.scrollIntoView())
    } else window.scrollTo(0, 0)
  }, [pathname, hash])
  return (
    <>
      <a href="#content" className="rt-skip">
        Skip to content
      </a>
      {s.demo && <DemoBar />}
      <Header />
      {s.demo && s.tour && <Guide />}
      <div id="content" tabIndex={-1}>
        <ErrorBoundary key={pathname}>
          <Routes>
            <Route path="/demo" element={s.demo ? <Demo /> : <Navigate to={home} replace />} />
            {['login', 'signup', 'forgot', 'reset', 'invite'].map((path) => (
              <Route key={path} path={'/' + path} element={<Auth page={path} />} />
            ))}
            <Route path="/profile" element={me ? <Profile /> : loggedOut} />
            <Route path="/onboard" element={<Onboard />} />
            <Route path="/messages" element={me ? <Messages /> : loggedOut} />
            <Route path="/notifications" element={me ? <Notifications /> : loggedOut} />
            <Route path="/inbox" element={s.demo || me ? <Notifications local /> : loggedOut} />
            {['help', 'privacy', 'terms'].map((path) => (
              <Route key={path} path={'/' + path} element={<Help page={path} />} />
            ))}
            <Route
              path="/ops/*"
              element={
                !me ? (
                  loggedOut
                ) : me.role === 'renter' || home === '/onboard' ? (
                  <Navigate to={home} replace />
                ) : (
                  <Ops />
                )
              }
            />
            <Route path="/*" element={<Store />} />
          </Routes>
        </ErrorBoundary>
      </div>
      {!ops && !pathname.startsWith('/messages') && !pathname.startsWith('/checkout') && <Footer />}
    </>
  )
}

export default function App() {
  const client = useQueryClient()
  const [streaming, setStreaming] = useState(false)
  const [offline, setOffline] = useState(!navigator.onLine)
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null)
  const [changing, setChanging] = useState(false)
  const [redirect, setRedirect] = useState<string>()
  const { pathname, search, hash } = useLocation()
  const navigate = useNavigate()
  // During a role change keep the previous route unmounted until the target
  // URL has committed. Otherwise the old route's permission redirect can win.
  useEffect(() => {
    if (!redirect || changing) return
    if (pathname + search + hash === redirect) setRedirect(undefined)
    else navigate(redirect, { replace: true })
  }, [redirect, changing, pathname, search, hash, navigate])
  const channel = useRef<BroadcastChannel | null>(null)
  const changeLock = useRef(false)
  const session = useQuery({
    queryKey,
    queryFn: ({ signal }) => api('/state', undefined, signal),
    refetchInterval: streaming ? 60000 : 6000,
    staleTime: 1000,
  })
  const s = session.data
  const key = s ? `${s.id}-${s.me?.id ?? 'guest'}-${s.me?.role ?? ''}` : ''
  const refresh = useCallback(async () => {
    await client.invalidateQueries({ queryKey, refetchType: 'active' })
    return client.getQueryData(queryKey)
  }, [client])
  const toast = useCallback((message: string, error = false) => setNotice({ message, error }), [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), notice.error ? 6500 : 3400)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const online = () => {
        setOffline(false)
        void refresh()
      },
      disconnected = () => setOffline(true)
    window.addEventListener('online', online)
    window.addEventListener('offline', disconnected)
    if ('BroadcastChannel' in window) {
      channel.current = new BroadcastChannel('rentora-session')
      channel.current.onmessage = () => {
        setNotice(null)
        void client.resetQueries()
      }
    }
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', disconnected)
      channel.current?.close()
    }
  }, [client, refresh])
  useEffect(() => {
    if (!key || offline || changing) return
    const source = new EventSource('/api/v1/events')
    source.onopen = () => {
      setStreaming(true)
      void refresh()
    }
    source.onerror = () => setStreaming(false)
    source.onmessage = () => void refresh()
    return () => {
      source.close()
      setStreaming(false)
    }
  }, [key, offline, changing, refresh])
  const act = useCallback(
    async (action: string, payload: any = {}, to?: string) => {
      const auth = identityChange.has(action)
      if (auth && changeLock.current) throw new Error('Your session is changing. Try again in a moment.')
      if (auth) changeLock.current = true
      try {
        const result = await api('/actions/' + action, payload)
        if (auth) {
          setChanging(true)
          setNotice(null)
          await client.cancelQueries()
          client.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' })
          channel.current?.postMessage('changed')
        }
        await refresh()
        if (auth && to) setRedirect(to)
        return result
      } catch (e: any) {
        toast(e.message || 'Request failed. Please retry.', true)
        if ([401, 403, 409, 410].includes(e.status)) void refresh()
        throw e
      } finally {
        if (auth) {
          changeLock.current = false
          setChanging(false)
        }
      }
    },
    [refresh, toast, client],
  )
  const upload = useCallback(
    async (file: File, progress?: (n: number) => void) => {
      try {
        return await uploadFile(file, progress)
      } catch (e: any) {
        toast(e.message, true)
        throw e
      }
    },
    [toast],
  )
  if (session.isError && (!s || [401, 403, 410].includes((session.error as any).status)))
    return (
      <main className="rt-status">
        <Brand />
        <Empty
          title="Can’t reach Rentora"
          body="Make sure the API and MongoDB are running. For a fresh local setup, run npm run setup:demo then npm run dev."
        />
        <button className="btn solid" onClick={() => session.refetch()}>
          <RotateCcw size={16} />
          Reconnect
        </button>
      </main>
    )
  if (!s || changing || redirect)
    return (
      <main role="status" className="rt-loading">
        <Brand />
        <span className="rc-spinner" aria-hidden="true" />
        <span className="sr-only">Loading workspace</span>
      </main>
    )
  return (
    <AppContext.Provider value={{ s, act, upload, refresh, toast }}>
      {(offline || session.isError) && (
        <div className="rt-offline" role="status">
          <CloudOff size={16} />
          Connection interrupted. Changes must be confirmed by Rentora.
          <button onClick={refresh}>Retry</button>
        </div>
      )}
      <Layout key={key} />
      <Controls.Hints />
      {notice && (
        <div
          role={notice.error ? 'alert' : 'status'}
          className={`rt-toast ${notice.error ? 'rt-toast-error' : ''}`}
        >
          {notice.error ? <CircleAlert size={19} /> : <CheckCircle2 size={19} />}
          {notice.message}
          <button onClick={() => setNotice(null)} aria-label="Dismiss">
            <X size={18} />
          </button>
        </div>
      )}
    </AppContext.Provider>
  )
}
