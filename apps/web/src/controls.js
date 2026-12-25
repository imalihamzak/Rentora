import {
  createElement as h,
  Fragment,
  Children,
  useRef,
  useState,
  useLayoutEffect,
  useId,
  useEffect,
} from 'react'
import { createPortal as portal } from 'react-dom'
import { DateTime } from 'luxon'

const paths = {
  console: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  down: 'm6 9 6 6 6-6',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  check: 'm5 12 4 4 10-10',
  close: 'm6 6 12 12M18 6 6 18',
  calendar:
    'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M8 14h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 7v5l3.5 2',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15.5 15.5 21 21',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
}
const icon = (name, size = 16) =>
  h(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      'aria-hidden': true,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.8,
      strokeLinejoin: 'round',
      strokeLinecap: 'round',
      className: 'rc-i rc-i-' + name,
    },
    h('path', { d: paths[name] }),
  )
const button = (props, ...children) => h('button', { type: 'button', ...props }, ...children)
const focus = (el) => el?.focus({ preventScroll: true })
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
const hourLabel = (v) => (v === 24 ? '12 AM (next day)' : (v % 12 || 12) + (v >= 12 ? ' PM' : ' AM'))
const hours = (min = 0, max = 23) =>
  Array.from({ length: max - min + 1 }, (_, i) => ({ value: String(i + min), label: hourLabel(i + min) }))
const date = (value) => DateTime.fromISO(value || '', { zone: 'UTC', locale: 'en-US' })
const iso = (d) => d.toISODate()

// Keep overlays in the active modal's top layer, outside clipped scroll containers.
function usePopup() {
  const anchor = useRef(null),
    panel = useRef(null),
    id = useId()
  const [open, setOpen] = useState(false)
  const close = (restore = false) => {
    setOpen(false)
    if (restore) focus(anchor.current)
  }
  useLayoutEffect(() => {
    if (!open) return
    const a = anchor.current,
      p = panel.current
    if (!a || !p) return
    const modal = a.closest('dialog')
    const within = (target) => a.contains(target) || p.contains(target)
    function outside(e) {
      if (!within(e.target)) close()
    }
    function escape(e) {
      if (e.key === 'Escape' || e.type === 'cancel') {
        e.preventDefault()
        e.stopPropagation()
        close(true)
      }
    }
    function position() {
      const bounds = a.getBoundingClientRect(),
        viewport = window.visualViewport
      const left = (viewport?.offsetLeft || 0) + 10,
        top = (viewport?.offsetTop || 0) + 10
      const right = left + (viewport?.width || document.documentElement.clientWidth) - 20
      const bottom = top + (viewport?.height || window.innerHeight) - 20
      const parent = a.closest('.rc-body,.op-dialog-body')?.getBoundingClientRect()
      if (
        bounds.bottom < Math.max(parent?.top ?? 0, top - 10) ||
        bounds.top > Math.min(parent?.bottom ?? Infinity, bottom + 10)
      ) {
        close()
        return
      }
      const style = p.style,
        cal = p.classList.contains('rc-calendar')
      const preferred = cal ? 322 : Math.max(bounds.width, Number(p.dataset.width) || 180)
      style.width = Math.min(right - left, preferred) + 'px'
      // Use natural height to avoid flipping back and forth as scrolling changes the available space.
      const list = p.querySelector('.rc-list')
      const height = list
        ? Math.min(292, list.scrollHeight) + p.offsetHeight - list.offsetHeight
        : p.scrollHeight + 2
      const below = bottom - bounds.bottom - 7,
        above = bounds.top - top - 7
      const up = below < height && above > below
      const space = up ? above : below
      // Keep the whole month and its actions together when the anchor is near mid-screen.
      const float = cal ? space < height : space < Math.min(height, 135)
      style.maxHeight = Math.max(40, float ? bottom - top : space) + 'px'
      const x = cal
        ? right - left < 440
          ? (left + right - p.offsetWidth) / 2
          : bounds.left + Math.min(bounds.width / 2, 104) - 96
        : bounds.left
      const y = float
        ? top + (bottom - top - p.offsetHeight) / 2
        : up
          ? bounds.top - 7 - p.offsetHeight
          : bounds.bottom + 7
      style.left = Math.round(clamp(x, left, right - p.offsetWidth)) + 'px'
      style.top = Math.round(clamp(y, top, bottom - p.offsetHeight)) + 'px'
      p.dataset.side = float ? 'center' : up ? 'up' : 'down'
    }
    function scroll(e) {
      if (!p.contains(e.target)) position()
    }
    position()
    const resize = new ResizeObserver(position)
    resize.observe(a)
    resize.observe(p)
    const listeners = [
      [window, 'resize', position],
      [window, 'scroll', scroll],
      [window.visualViewport, 'resize', position],
      [window.visualViewport, 'scroll', position],
      [document, 'pointerdown', outside],
      [document, 'focusin', outside],
      [document, 'keydown', escape],
      [modal, 'cancel', escape],
    ]
    for (const [el, name, fn] of listeners) el?.addEventListener(name, fn, true)
    return () => {
      resize.disconnect()
      for (const [el, name, fn] of listeners) el?.removeEventListener(name, fn, true)
    }
  }, [open])
  function render(cls, width, content, props = {}) {
    if (!open || !anchor.current) return null
    const host = anchor.current.closest('dialog') || document.body
    return portal(
      h(
        'div',
        {
          id,
          ref: panel,
          className: 'rc-popup ' + cls,
          'data-width': width,
          onClick: (e) => e.stopPropagation(),
          ...props,
        },
        content,
      ),
      host,
    )
  }
  return { anchor, panel, id, open, setOpen, close, render }
}

function useList(items, selected, choose, editable = false) {
  const pop = usePopup()
  const [index, move] = useState(-1)
  const active = items[index] && !items[index].disabled ? index : -1
  const search = useRef({ text: '', at: 0 })
  function show(i = selected) {
    move(i)
    pop.setOpen(true)
  }
  function commit(i) {
    if (!items[i] || items[i].disabled) return
    pop.close(true)
    choose(items[i].value)
  }
  function step(by, idx) {
    for (let i = 0; i < items.length; i++) {
      idx = (idx + by + items.length) % items.length
      if (!items[idx].disabled) return idx
    }
    return -1
  }
  const first = () => step(1, -1),
    last = () => step(-1, 0)
  function key(e) {
    if (e.nativeEvent.isComposing || e.metaKey || e.ctrlKey) return
    const k = e.key
    if (k === 'Tab') {
      pop.close()
      return
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      e.preventDefault()
      const by = k === 'ArrowDown' ? 1 : -1
      if (!pop.open) show(selected >= 0 ? selected : by > 0 ? first() : last())
      else move(active < 0 ? (by > 0 ? first() : last()) : step(by, active))
    } else if (k === 'Enter' || (!editable && k === ' ')) {
      if (pop.open && active >= 0) {
        e.preventDefault()
        commit(active)
      } else if (!editable) {
        e.preventDefault()
        show(selected >= 0 ? selected : first())
      } else pop.close()
    } else if (!editable && (k === 'Home' || k === 'End')) {
      e.preventDefault()
      show(k === 'Home' ? first() : last())
    } else if (!editable && k.length === 1 && !e.altKey) {
      e.preventDefault()
      const now = Date.now(),
        prev = search.current
      const str = k.toLocaleLowerCase(),
        text = (now - prev.at < 700 ? prev.text : '') + str
      search.current = { text, at: now }
      const prefix = text.split('').every((c) => c === str) ? str : text
      const pos = prefix.length === 1 ? (pop.open ? active : selected) + 1 : 0
      for (let i = 0; i < items.length; i++) {
        const n = (pos + i) % items.length
        if (!items[n].disabled && items[n].label.toLowerCase().startsWith(prefix)) {
          show(n)
          break
        }
      }
    }
  }
  useLayoutEffect(() => {
    if (!pop.open || active < 0) return
    const list = pop.panel.current?.querySelector('.rc-list'),
      el = list?.children[active]
    if (!el) return
    const y = el.offsetTop,
      end = y + el.offsetHeight
    if (y < list.scrollTop || end > list.scrollTop + list.clientHeight)
      list.scrollTop = y - (list.clientHeight - el.offsetHeight) / 2
  }, [active, pop.open])
  const bindings = {
    ref: pop.anchor,
    role: 'combobox',
    'aria-haspopup': 'listbox',
    'aria-expanded': pop.open,
    'aria-controls': pop.open ? pop.id + '-choices' : undefined,
    'aria-activedescendant': pop.open && active >= 0 ? pop.id + '-' + active : undefined,
    onKeyDown: key,
  }
  function menu(label, width, mark, heading) {
    const body = h(
      Fragment,
      null,
      heading && h('div', { className: 'rc-list-head' }, icon('clock', 15), heading),
      h(
        'div',
        { className: 'rc-list', role: 'listbox', id: pop.id + '-choices', 'aria-label': label },
        items.map(({ value, label: text, disabled }, i) =>
          h(
            'div',
            {
              role: 'option',
              id: pop.id + '-' + i,
              key: value,
              className: 'rc-option' + (active === i ? ' rc-active' : ''),
              'aria-selected': i === selected,
              'aria-disabled': disabled || undefined,
              onMouseDown: (e) => e.preventDefault(),
              onPointerMove: (e) => {
                if (e.pointerType === 'mouse' && !disabled) move(i)
              },
              onClick: () => commit(i),
            },
            mark && icon(mark),
            h('span', null, text),
            i === selected && icon('check', 17),
          ),
        ),
        !items.length && h('div', { className: 'rc-none' }, 'No options available'),
      ),
    )
    return pop.render('rc-options', width, body)
  }
  return { pop, show, bindings, menu }
}

function Choice({
  items,
  value,
  label,
  disabled,
  onPick,
  compact = false,
  clock = false,
  className = '',
  required,
  invalid,
  onBlur,
}) {
  const selected = items.findIndex((o) => o.value === String(value))
  const { pop, show, bindings, menu } = useList(items, selected, onPick)
  const current = items[selected]?.label || 'Select…'
  return h(
    Fragment,
    null,
    button(
      {
        ...bindings,
        disabled: disabled || !items.length,
        'aria-label': label,
        'aria-required': required,
        'aria-invalid': invalid,
        onBlur,
        className: 'rc-choice ' + className + (compact ? ' rc-compact' : ''),
        onClick: () => (pop.open ? pop.close() : show()),
      },
      clock && !compact && icon('clock', 17),
      h('span', { className: 'rc-value' }, current),
      icon('down', compact ? 14 : 17),
    ),
    menu(label, clock ? 158 : 196, null, clock ? label.replace(' (CT)', '') + ' · CT' : null),
  )
}

export function Select({
  children,
  ref: formRef,
  className,
  defaultValue,
  value,
  onChange,
  onBlur,
  disabled,
  required,
  name,
  clock,
  ...props
}) {
  const items = Children.toArray(children).map(({ props: p }) => {
    const label = Children.toArray(p.children).join('')
    return { label, value: String(p.value ?? label), disabled: p.disabled }
  })
  const input = useRef(null),
    init = String(defaultValue ?? items.find((o) => !o.disabled)?.value ?? '')
  const [local, setLocal] = useState(init),
    [invalid, setInvalid] = useState(false)
  const selected = value ?? (items.some((o) => o.value === local) ? local : init)
  const label = props['aria-label']
  useEffect(() => {
    const form = input.current?.form
    const reset = () => {
      setLocal(init)
      setInvalid(false)
    }
    form?.addEventListener('reset', reset)
    return () => form?.removeEventListener('reset', reset)
  }, [init])
  function pick(v) {
    setInvalid(false)
    if (value == null) setLocal(v)
    if (input.current) {
      input.current.value = v
      input.current.dispatchEvent(new Event('change', { bubbles: true }))
    } else onChange?.({ target: { value: v }, currentTarget: { value: v } })
  }
  // Named fields keep an invisible form binding for FormData, resets and registered refs.
  return h(
    Fragment,
    null,
    h(Choice, {
      items,
      value: selected,
      label,
      className,
      onPick: pick,
      disabled,
      required,
      clock,
      invalid: invalid || props['aria-invalid'],
      onBlur: onBlur ? () => onBlur({ target: input.current, type: 'blur' }) : undefined,
    }),
    (name || required) &&
      h(
        'select',
        {
          name,
          required,
          disabled,
          ref: (el) => {
            input.current = el
            if (typeof formRef === 'function') formRef(el)
            else if (formRef) formRef.current = el
          },
          value,
          defaultValue: value == null ? defaultValue : undefined,
          hidden: true,
          'aria-hidden': true,
          tabIndex: -1,
          style: { display: 'none' },
          onInvalid: (e) => {
            e.preventDefault()
            setInvalid(true)
            focus(e.target.previousElementSibling)
          },
          onChange: (e) => {
            if (value == null) setLocal(e.target.value)
            onChange?.(e)
          },
        },
        children,
      ),
    invalid && h('small', { className: 'rc-error', role: 'alert' }, 'Please choose an option.'),
  )
}

export function Suggestions({ items, label, mark, ...props }) {
  const [typing, setTyping] = useState(false)
  const q = typing ? props.value.trim().toLowerCase() : ''
  const filtered = items.filter((t) => t.toLowerCase().includes(q)).map((t) => ({ label: t, value: t }))
  const selected = filtered.findIndex((o) => o.value === props.value)
  const { pop, show, bindings, menu } = useList(
    filtered,
    selected,
    (v) => {
      setTyping(false)
      props.onChange({ target: { value: v } })
    },
    true,
  )
  return h(
    Fragment,
    null,
    h('input', {
      ...props,
      ...bindings,
      autoComplete: 'off',
      'aria-autocomplete': 'list',
      'aria-label': label,
      onClick: () => {
        if (!pop.open) {
          setTyping(false)
          show(-1)
        }
      },
      onChange: (e) => {
        setTyping(true)
        props.onChange(e)
        if (items.some((t) => t.toLowerCase().includes(e.target.value.trim().toLowerCase()))) show(-1)
        else pop.close()
      },
      onBlur: () => {
        setTyping(false)
        pop.close()
      },
    }),
    menu(label, mark === 'pin' ? 246 : 225, mark),
  )
}

function Calendar({ label, value, min, max, reference, start, end, select, close, marked }) {
  const asDay = (v) => date(v?.slice(0, 10))
  const low = asDay(min),
    high = asDay(max),
    chosen = asDay(value)
  const bound = (d) => (low.isValid && d < low ? low : high.isValid && d > high ? high : d)
  const disabled = (d) => !d.isValid || bound(d) !== d
  const [cursor, setCursor] = useState(() =>
    bound(
      chosen.isValid ? chosen : asDay(reference).isValid ? asDay(reference) : DateTime.utc().startOf('day'),
    ),
  )
  const [months, setMonths] = useState(false)
  const grid = useRef(null)
  const month = cursor.startOf('month'),
    first = month.minus({ days: month.weekday % 7 })
  const before = months ? cursor.startOf('year').minus({ days: 1 }) : month.minus({ days: 1 })
  const after = months ? cursor.startOf('year').plus({ years: 1 }) : month.plus({ months: 1 })
  function navigate(by) {
    setCursor(bound(cursor.plus(months ? { years: by } : { months: by })))
  }
  function keys(e) {
    const k = e.key,
      delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: months ? -3 : -7, ArrowDown: months ? 3 : 7 }
    if (k === 'PageUp' || k === 'PageDown') {
      const by = k === 'PageDown' ? 1 : -1
      if (e.shiftKey || months) setCursor(bound(cursor.plus({ years: by })))
      else navigate(by)
    } else if (k === 'Home' || k === 'End') {
      setCursor(
        bound(
          months
            ? cursor.set({ month: k === 'Home' ? 1 : 12 })
            : cursor.plus({ days: (k === 'Home' ? 0 : 6) - (cursor.weekday % 7) }),
        ),
      )
    } else if (Object.hasOwn(delta, k)) {
      setCursor(bound(cursor.plus(months ? { months: delta[k] } : { days: delta[k] })))
    } else return
    e.preventDefault()
  }
  useLayoutEffect(() => {
    focus(grid.current?.querySelector('[tabindex="0"]'))
  }, [cursor, months])
  const nav = (dir, d) =>
    button(
      {
        className: 'rc-nav',
        disabled: disabled(d),
        'aria-label': (dir < 0 ? 'Previous ' : 'Next ') + (months ? 'year' : 'month'),
        onClick: () => navigate(dir),
      },
      icon(dir < 0 ? 'left' : 'right', 17),
    )
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = first.plus({ days: i }),
      key = iso(d),
      active = marked ? marked.includes(key) : key === value
    const otherBoundary = key === (value === start ? end : start)
    return button(
      {
        key,
        'aria-label': d.toFormat('cccc, LLLL d, yyyy'),
        'aria-pressed': active,
        'aria-current': key === reference ? 'date' : undefined,
        disabled: disabled(d),
        tabIndex: key === iso(cursor) ? 0 : -1,
        className:
          'rc-day' +
          (d.month !== cursor.month ? ' rc-out' : '') +
          (otherBoundary ? ' rc-edge' : '') +
          (key > start && key < end ? ' rc-between' : ''),
        onClick: () => {
          if (marked) setCursor(d)
          else close(true)
          select(key)
        },
      },
      d.day,
    )
  })
  const monthChoices = () =>
    Array.from({ length: 12 }, (_, i) => {
      const d = cursor.set({ month: i + 1 }),
        off = bound(d).month !== d.month || bound(d).year !== d.year
      return button(
        {
          key: i,
          disabled: off,
          tabIndex: cursor.month === i + 1 ? 0 : -1,
          'aria-label': d.toFormat('LLLL yyyy'),
          'aria-pressed': chosen.month === i + 1 && chosen.year === d.year,
          onClick: () => {
            setCursor(bound(d))
            setMonths(false)
          },
        },
        d.toFormat('LLL'),
      )
    })
  return h(
    Fragment,
    null,
    h(
      'div',
      { className: 'rc-cal-top' },
      icon('calendar'),
      label,
      button(
        { className: 'rc-nav', 'aria-label': 'Close calendar', onClick: () => close(true) },
        icon('close'),
      ),
    ),
    h(
      'div',
      { className: 'rc-month-nav' },
      nav(-1, before),
      button(
        {
          className: 'rc-month',
          'aria-live': 'polite',
          'aria-label': months ? 'Show days' : 'Choose month and year',
          onClick: () => setMonths(!months),
        },
        cursor.toFormat(months ? 'yyyy' : 'LLLL yyyy'),
        icon('down', 15),
      ),
      nav(1, after),
    ),
    !months &&
      h(
        'div',
        { className: 'rc-weekdays', 'aria-hidden': true },
        ...['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => h('span', { key: d }, d)),
      ),
    h(
      'div',
      { className: months ? 'rc-month-grid' : 'rc-days', ref: grid, onKeyDown: keys },
      months ? monthChoices() : days,
    ),
    marked &&
      h(
        'div',
        { className: 'rc-cal-foot' },
        h('span', { 'aria-live': 'polite' }, marked.length + ' selected'),
        button({ className: 'op-btn green', onClick: () => close(true) }, 'Done'),
      ),
  )
}

function DateButton({ compact = false, disabled, label, value, placeholder = 'Choose date', ...props }) {
  const pop = usePopup(),
    d = date(value)
  return h(
    Fragment,
    null,
    button(
      {
        ref: pop.anchor,
        disabled,
        'aria-label': label,
        'aria-haspopup': 'dialog',
        'aria-expanded': pop.open,
        'aria-controls': pop.open ? pop.id : undefined,
        'aria-describedby': pop.id + '-value',
        className: 'rc-date rc-choice' + (compact ? ' rc-compact' : ''),
        onClick: () => pop.setOpen(!pop.open),
        onKeyDown: (e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            pop.setOpen(true)
          }
        },
      },
      !compact && icon('calendar', 17),
      h(
        'span',
        { className: 'rc-value', id: pop.id + '-value' },
        d.isValid && !props.marked ? d.toFormat(compact ? 'EEE, MMM d' : 'MMM d, yyyy') : placeholder,
      ),
      !compact && icon('down', 15),
    ),
    pop.render('rc-calendar', 322, h(Calendar, { label, value, ...props, close: pop.close }), {
      role: 'dialog',
      'aria-label': label + ' calendar',
      onKeyDown: (e) => {
        if (e.key !== 'Tab') return
        const keys = Array.from(
          e.currentTarget.querySelectorAll('button:not(:disabled):not([tabindex="-1"])'),
        )
        if ((e.shiftKey && e.target === keys[0]) || (!e.shiftKey && e.target === keys.at(-1))) {
          // Return Tab navigation to the field's position in the page, not the portal.
          pop.close(true)
        }
      },
    }),
  )
}

export function ClosedDates({ initial = [], reference }) {
  const [selected, setSelected] = useState(() => [...new Set(initial || [])].sort())
  const [last, setLast] = useState()
  const field = useRef(null)
  function toggle(day) {
    setLast(day)
    setSelected((list) => (list.includes(day) ? list.filter((v) => v !== day) : [...list, day].sort()))
  }
  return h(
    'div',
    { className: 'op-field rc-closures', ref: field, role: 'group', 'aria-label': 'Closed dates' },
    h('span', null, 'Closed dates'),
    h(DateButton, {
      label: 'Closed dates',
      value: last,
      reference,
      marked: selected,
      select: toggle,
      placeholder: 'Select dates',
    }),
    h('input', { type: 'hidden', name: 'closed', value: selected.join(',') }),
    selected.length > 0 &&
      h(
        'div',
        { className: 'rc-chips' },
        selected.map((day) => {
          const text = date(day).toFormat('MMM d, yyyy')
          return button(
            {
              key: day,
              'aria-label': 'Remove ' + text,
              onClick: () => {
                toggle(day)
                focus(field.current.querySelector('.rc-date'))
              },
            },
            text,
            icon('close', 15),
          )
        }),
      ),
  )
}

export function RentalDates({ start, end, reference, compact, extend, change }) {
  const from = iso(start),
    to = iso(end)
  return h(
    'div',
    { className: 'st-dates' + (compact ? ' st-compact' : '') },
    [start, end].map((d, i) => {
      const key = i ? 'end' : 'start',
        title = i ? 'Return' : 'Start',
        value = iso(d),
        disabled = !i && extend
      return h(
        'div',
        { key, className: 'st-date' },
        h('div', null, icon('calendar', 17), title),
        h(
          'div',
          null,
          h(DateButton, {
            compact: true,
            label: title + ' date',
            value,
            reference,
            start: from,
            end: to,
            min: i ? from : reference,
            disabled,
            select: (v) => change(key, v, d.isValid ? d.hour : 9),
          }),
          h(Choice, {
            compact: true,
            clock: true,
            label: title + ' time',
            items: hours(),
            value: d.hour,
            disabled,
            onPick: (v) => change(key, value, Number(v)),
          }),
        ),
      )
    }),
  )
}

function DateField({ label, value, onChange, type, disabled, min, max, name }) {
  const dateOnly = type === 'date',
    [day, time = '09:00'] = (value || '').split('T')
  function update(v) {
    onChange({ target: { name, value: v } })
  }
  return h(
    'span',
    { className: dateOnly ? 'rc-date-field' : 'rc-date-field rc-datetime' },
    h(DateButton, {
      label,
      value: day,
      disabled,
      min,
      max,
      select: (d) => update(dateOnly ? d : d + 'T' + time),
    }),
    !dateOnly &&
      h(Choice, {
        items: hours(),
        value: Number(time.slice(0, 2)),
        disabled,
        clock: true,
        label: label.replace(' (Central)', '') + ' time',
        onPick: (t) => update(day + 'T' + t.padStart(2, '0') + ':00'),
      }),
    name && h('input', { type: 'hidden', name, value, disabled }),
  )
}

export function Input({ label, ...props }) {
  if (['date', 'datetime-local'].includes(props.type)) return h(DateField, { ...props, label })
  if (['open', 'close'].includes(props.name) && props.type === 'number') {
    const items = hours(Number(props.min), Number(props.max))
    return h(
      Select,
      { ...props, 'aria-label': label, clock: true },
      items.map((o) => h('option', { key: o.value, value: o.value }, o.label)),
    )
  }
  const inputMode =
    props.type === 'number' && Number(props.min) >= 0
      ? props.step && props.step !== '1'
        ? 'decimal'
        : 'numeric'
      : undefined
  return h('input', { inputMode, ...props })
}

export function FileChoice(props) {
  const ref = useRef(null)
  return h(
    Fragment,
    null,
    button(
      {
        className: 'rc-file',
        disabled: props.disabled,
        onClick: () => ref.current?.click(),
        'aria-label': props['aria-label'] ? 'Upload ' + props['aria-label'] : 'Upload evidence',
      },
      icon('upload', 19),
      h('span', null, 'Choose image'),
      h('small', null, 'JPG, PNG or WebP'),
    ),
    h('input', { ...props, ref, tabIndex: -1, hidden: true, style: { display: 'none' } }),
  )
}

// Scroll only the contents. The title and the filter actions remain reachable.
export function ModalContent({ children }) {
  const [head, ...content] = Children.toArray(children)
  const filter = content.length === 1 && content[0].props?.className === 'rc-filter'
  const rows = filter ? Children.toArray(content[0].props.children) : content
  const actions = filter ? rows.pop() : null
  return h(
    'div',
    { className: 'rt-modal-content' + (filter ? ' rc-filter-panel' : '') },
    head,
    h('div', { className: 'rc-body' }, rows),
    actions && h('div', { className: 'rc-actions' }, actions),
  )
}
// Retain constraint validation and show the first error in the field's own layout.
export function Form({ children, ...props }) {
  const [issue, setIssue] = useState(null)
  const id = useId()
  useLayoutEffect(() => {
    if (!issue) return
    const el = issue.target
    const prev = el.getAttribute('aria-describedby')
    el.setAttribute('aria-describedby', [prev, id].filter(Boolean).join(' '))
    el.classList.add('rc-invalid')
    el.focus()
    return () => {
      el.classList.remove('rc-invalid')
      if (prev) el.setAttribute('aria-describedby', prev)
      else el.removeAttribute('aria-describedby')
    }
  }, [issue])
  function invalid(e) {
    e.preventDefault()
    const target = e.target
    if (e.currentTarget.querySelector(':invalid') !== target || target.hidden) return
    setIssue({ target, message: target.validationMessage, host: target.closest('label') || e.currentTarget })
  }
  const clear = () => {
    if (issue) setIssue(null)
  }
  return h(
    'form',
    {
      ...props,
      onInvalidCapture: invalid,
      onInputCapture: clear,
      onChangeCapture: clear,
      onResetCapture: clear,
    },
    children,
    issue && portal(h('span', { id, className: 'rc-hint-error', role: 'alert' }, issue.message), issue.host),
  )
}

// One themed tooltip for pins, calendar blocks, reports and icon buttons.
export function Hints() {
  const [target, setTarget] = useState(null)
  const tip = useRef(null),
    id = useId()
  useEffect(() => {
    let timer
    function hide() {
      clearTimeout(timer)
      setTarget(null)
    }
    function show(e) {
      if (e.pointerType === 'touch') return
      const t = e.target.closest?.('[data-rc-tip]')
      if (!t || !t.dataset.rcTip || t.contains(e.relatedTarget)) return
      if (e.type === 'focusin' && !t.matches(':focus-visible')) return
      hide()
      timer = setTimeout(() => {
        if (t.isConnected) setTarget(t)
      }, 400)
    }
    function leave(e) {
      if (!e.target.closest?.('[data-rc-tip]')?.contains(e.relatedTarget)) hide()
    }
    const events = [
      ['pointerover', show],
      ['pointerout', leave],
      ['focusin', show],
      ['focusout', hide],
      ['pointerdown', hide],
      ['scroll', hide],
      ['keydown', hide],
      ['resize', hide],
    ]
    events.forEach(([k, fn]) => window.addEventListener(k, fn, true))
    return () => {
      clearTimeout(timer)
      events.forEach(([k, fn]) => window.removeEventListener(k, fn, true))
    }
  }, [])
  useLayoutEffect(() => {
    if (!target) return
    const b = target.getBoundingClientRect(),
      el = tip.current
    el.style.left =
      clamp(
        b.left + (b.width - el.offsetWidth) / 2,
        8,
        document.documentElement.clientWidth - el.offsetWidth - 8,
      ) + 'px'
    el.style.top = (b.top > el.offsetHeight + 16 ? b.top - el.offsetHeight - 8 : b.bottom + 8) + 'px'
    const prev = target.getAttribute('aria-describedby')
    target.setAttribute('aria-describedby', [prev, id].filter(Boolean).join(' '))
    return () => {
      if (prev) target.setAttribute('aria-describedby', prev)
      else target.removeAttribute('aria-describedby')
    }
  }, [target])
  return (
    target &&
    portal(
      h('div', { id, ref: tip, className: 'rc-tip', role: 'tooltip' }, target.dataset.rcTip),
      target.closest('dialog') || document.body,
    )
  )
}
export function ConsoleIcon() {
  return icon('console', 20)
}
