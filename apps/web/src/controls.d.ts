import type { ComponentPropsWithRef, HTMLProps, ReactElement, ReactNode } from 'react'
import type { DateTime } from 'luxon'

export function Form(props: ComponentPropsWithRef<'form'>): ReactElement
export function Select(props: HTMLProps<HTMLSelectElement>): ReactElement
export function Input(props: HTMLProps<HTMLInputElement> & { label: string }): ReactElement
export function FileChoice(props: ComponentPropsWithRef<'input'>): ReactElement
export function Suggestions(
  props: ComponentPropsWithRef<'input'> & {
    label: string
    items: readonly string[]
    mark: 'search' | 'pin'
  },
): ReactElement
export function RentalDates(props: {
  start: DateTime
  end: DateTime
  reference?: string | null
  compact: boolean
  extend: boolean
  change: (which: 'start' | 'end', day: string, hour: number) => void
}): ReactElement
export function ClosedDates(props: { initial?: string[]; reference: string | null }): ReactElement
export function ModalContent(props: { children: ReactNode }): ReactElement
export function Hints(): ReactElement | null
export function ConsoleIcon(): ReactElement
