import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  ChevronDown,
  Heart,
  HelpCircle,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Package,
  Plus,
  ShoppingCart,
  UserRound,
  X,
} from 'lucide-react'
import { destination, roleNames, useApp } from './api'
import { Brand, Initials, unread } from './ui'

export function Header() {
  const { s, act } = useApp(),
    loc = useLocation(),
    navigate = useNavigate()
  const [menu, setMenu] = useState('')
  const ref = useRef<HTMLElement>(null)
  const me = s.me
  const ops = me && me.role !== 'renter'
  const unreadNotifications = s.notifications?.filter((n: any) => !n.read).length || 0
  const chats = me ? s.threads?.reduce((n: number, t: any) => n + unread(t, me.id), 0) || 0 : 0
  const cartCount =
    s.cart?.reduce((n: number, b: any) => n + b.items.reduce((sum: number, i: any) => sum + i.qty, 0), 0) || 0
  const badge = (n: number) => (n > 0 ? <span className="rt-badge">{n > 99 ? '99+' : n}</span> : null)
  const home = destination(me)
  const next = '/login?next=' + encodeURIComponent(loc.pathname + loc.search)
  const current = loc.pathname
  useEffect(() => setMenu(''), [loc.key])
  useEffect(() => {
    if (!menu) return
    const outside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) setMenu('')
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu('')
        ref.current?.querySelector<HTMLButtonElement>('[data-opener="' + menu + '"]')?.focus()
      }
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', escape)
    window.addEventListener('focusin', outside)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('keydown', escape)
      window.removeEventListener('focusin', outside)
    }
  }, [menu])
  const toggle = (id: string) => ({
    onClick: () => setMenu(menu === id ? '' : id),
    'data-opener': id,
    'aria-expanded': menu === id,
    'aria-controls': 'rt-menu',
  })
  const signOut = async () => {
    try {
      await act('logout')
      navigate('/', { replace: true })
    } catch {
      /* Action displays server error. */
    }
  }
  const mobile = menu === 'mobile'
  return (
    <header className={`rt-header ${current.startsWith('/ops') ? 'rt-header-ops' : ''}`} ref={ref}>
      <div className="rt-head-content">
        <Brand to={ops ? home : '/'} />
        <nav aria-label="Main" className="rt-nav">
          {ops ? (
            <>
              <Link to={home} className="rt-nav-link">
                <LayoutGrid size={17} />
                {s.vendors.find((v: any) => v.id === me.vendorId)?.name || roleNames[me.role]}
              </Link>
              <Link to="/" className="rt-nav-link">
                Marketplace
              </Link>
            </>
          ) : (
            <>
              <button className="rt-nav-link" {...toggle('equipment')}>
                Equipment <ChevronDown size={15} />
              </button>
              {me ? (
                <Link to="/bookings" className="rt-nav-link">
                  My rentals
                </Link>
              ) : (
                <Link to="/help" className="rt-nav-link">
                  How it works
                </Link>
              )}
            </>
          )}
        </nav>
        <div className="rt-tools">
          {!ops && (
            <>
              <Link to="/onboard" className="rt-list-equipment">
                <Plus size={17} />
                List equipment
              </Link>
              <Link
                to="/favorites"
                className="rt-tool rt-saved"
                aria-label="Saved equipment"
                data-rc-tip="Saved equipment"
              >
                <Heart size={20} />
                {badge(s.favorites?.length)}
              </Link>
              <Link
                to="/cart"
                className="rt-tool"
                aria-label={`Basket, ${cartCount} items`}
                data-rc-tip="Basket"
              >
                <ShoppingCart size={20} />
                {badge(cartCount)}
              </Link>
            </>
          )}
          {me && (
            <>
              <Link
                to="/messages"
                className="rt-tool rt-chats"
                aria-label={`Messages, ${chats} unread`}
                data-rc-tip="Messages"
              >
                <MessageCircle size={20} />
                {badge(chats)}
              </Link>
              <Link
                to="/notifications"
                className="rt-tool"
                aria-label={`Notifications, ${unreadNotifications} unread`}
                data-rc-tip="Notifications"
              >
                <Bell size={20} />
                {badge(unreadNotifications)}
              </Link>
            </>
          )}
          {me ? (
            <button className="rt-user" aria-label="Account" {...toggle('account')}>
              <Initials name={me.name} />
              <ChevronDown size={15} />
            </button>
          ) : (
            <Link to={next} className="rt-signin">
              <UserRound size={17} />
              Sign in
            </Link>
          )}
          <button className="rt-tool rt-burger" aria-label="Navigation" {...toggle('mobile')}>
            {mobile ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {menu === 'equipment' && (
          <nav id="rt-menu" className="rt-dropdown rt-equipment-menu" aria-label="Browse equipment">
            <Link to="/search">
              <LayoutGrid size={17} />
              All equipment
            </Link>
            {s.categories.map((category: string) => (
              <Link to={'/search?category=' + encodeURIComponent(category)} key={category}>
                {category}
              </Link>
            ))}
          </nav>
        )}
        {(mobile || menu === 'account') && (
          <nav className="rt-dropdown" id="rt-menu" aria-label="Account and navigation">
            {me ? (
              <div className="rt-account-bio">
                <strong>{me.name}</strong>
                <span>{me.email}</span>
                <span>{roleNames[me.role]}</span>
              </div>
            ) : (
              <Link to={next}>
                <UserRound size={17} />
                Sign in or create an account
              </Link>
            )}
            {ops ? (
              <Link to={home}>
                <LayoutGrid size={17} />
                Open console
              </Link>
            ) : (
              <>
                <Link to="/bookings">
                  <Package size={17} />
                  My rentals
                </Link>
                <Link to="/favorites">
                  <Heart size={17} />
                  Saved equipment
                </Link>
                <Link to="/onboard">
                  <Plus size={17} />
                  List equipment
                </Link>
              </>
            )}
            <Link to="/search">
              <BookOpen size={17} />
              Browse equipment
            </Link>
            {me && (
              <>
                <Link to="/messages">
                  <MessageCircle size={17} />
                  Messages {chats > 0 && `(${chats})`}
                </Link>
                <Link to="/profile">
                  <UserRound size={17} />
                  Profile & preferences
                </Link>
              </>
            )}
            {s.demo && (
              <Link to="/inbox">
                <Mail size={17} />
                Local inbox
              </Link>
            )}
            <Link to="/help">
              <HelpCircle size={17} />
              Help
            </Link>
            {me && (
              <button onClick={signOut}>
                <LogOut size={17} />
                Sign out
              </button>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}

export function Footer() {
  const { s } = useApp()
  return (
    <footer className="rt-footer">
      <div>
        <Brand />
        <span>Austin, TX · Central Time</span>
        <nav aria-label="Footer">
          <Link to="/help">Help</Link>
          <Link to="/terms">Rental terms</Link>
          <Link to="/privacy">Privacy</Link>
          {s.demo && <Link to="/demo">Interactive demo</Link>}
        </nav>
      </div>
    </footer>
  )
}
