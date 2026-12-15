import { useEffect, useRef, type ReactNode } from 'react'

export function Icon({
  name,
  className = 'text-base',
  fill = false,
}: {
  name: string
  className?: string
  fill?: boolean
}) {
  return (
    <span
      aria-hidden="true"
      className={'icon ' + className}
      style={fill ? { fontVariationSettings: '"FILL" 1' } : undefined}
    >
      {name}
    </span>
  )
}

export function Arrows({
  label,
  onMove,
  variant,
}: {
  label: string
  onMove: (step: number) => void
  variant: 'hero' | 'gallery'
}) {
  const hero = variant === 'hero'
  return [-1, 1].map((step) => {
    const position = hero
      ? step < 0
        ? 'left-2 lg:left-4'
        : 'right-2 lg:right-4'
      : step < 0
        ? '-left-3 lg:-left-4'
        : '-right-3 lg:-right-4'
    const style = hero
      ? 'translate-y-2 bg-white/90 hover:bg-white shadow-sm lg:size-10 lg:shadow-md'
      : '-translate-y-1/2 bg-white shadow-md border border-line lg:size-9 hover:bg-panel'
    return (
      <button
        key={step}
        aria-label={label + (step < 0 ? ' trước' : ' tiếp theo')}
        onClick={() => onMove(step)}
        className={'round absolute top-1/2 z-10 size-8 text-primary ' + position + ' ' + style}
      >
        <Icon
          name={step < 0 ? 'chevron_left' : 'chevron_right'}
          className={hero ? 'text-base lg:text-2xl' : 'text-base'}
        />
      </button>
    )
  })
}

export function CustomerContact({ booking }: { booking: { customerName?: string; phone: string } }) {
  const name = booking.customerName?.trim() || 'Khách'
  return <p className="min-w-0 break-words text-label sm:text-subtitle">
    {name} - <a className="whitespace-nowrap text-primary underline underline-offset-2" href={'tel:' + booking.phone}>{booking.phone}</a>
  </p>
}

export function Modal({
  title,
  close,
  children,
  busy = false,
  closeOnBackdrop = true,
}: {
  title: string
  close: () => void
  children: ReactNode
  busy?: boolean
  closeOnBackdrop?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className="m-auto w-[calc(100%-32px)] max-w-md rounded-lg border border-line bg-white text-ink shadow-xl"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) close()
      }}
      onClick={(event) => {
        if (closeOnBackdrop && !busy && event.target === event.currentTarget) close()
      }}
    >
      <div className="flex flex-col gap-4 p-6 text-body">
        <div className="row">
          <h2 id="dialog-title" className="min-w-0 break-words text-subheading">
            {title}
          </h2>
          <button className="round size-9 shrink-0 hover:bg-surface" aria-label="Đóng cửa sổ" onClick={close} disabled={busy}>
            <Icon name="close" className="text-2xl" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
