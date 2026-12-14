import { useState, useEffect, useRef } from 'react'
import { photo, shop, slides } from '../content'
import { Arrows, Icon } from './Common'

const links = [
  ['top', 'home', 'Trang chủ'],
  ['booking-section', 'calendar_month', 'Đặt lịch'],
  ['services-section', 'content_cut', 'Dịch vụ'],
  ['hairstyles-section', 'face', 'Mẫu tóc'],
  ['footer-map-section', 'location_on', 'Địa chỉ shop'],
]

export function Header({ onLookup }: { onLookup: () => void }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('top')
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    const sections = links.map(([id]) => document.getElementById(id)!)
    const update = () => {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      const current = sections.findLast((section) => section.getBoundingClientRect().top <= 100)
      setActive(bottom ? 'footer-map-section' : current?.id ?? 'top')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <header ref={header} className="fixed inset-x-0 top-3 z-40 px-2.5 lg:top-4 lg:px-6">
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-1 rounded-full border border-line/60 bg-white/95 px-2.5 shadow-lg backdrop-blur-md lg:h-16 lg:gap-4 lg:border-line lg:px-6">
        <a href="#top" className="flex min-w-0 items-center gap-1.5 lg:gap-2" onClick={() => setOpen(false)}>
          <img
            src={photo('logo')}
            alt=""
            className="size-8 shrink-0 rounded-full border border-primary bg-black object-cover lg:size-11 lg:border-2 lg:shadow-sm"
          />
          <span className="brand whitespace-nowrap text-caption tracking-tight text-primary lg:text-title lg:leading-none">
            {shop.name}
          </span>
        </a>
        <div className="flex shrink-0 items-center gap-1 lg:gap-4">
          <a
            className="rounded-full bg-primary px-2 py-1 text-tiny text-white lg:hidden"
            href="#booking-section"
            onClick={() => setOpen(false)}
          >
            Đặt lịch
          </a>
          <nav
            id="menu"
            aria-label="Điều hướng chính"
            className={
              (open ? 'flex' : 'hidden') +
              ' absolute inset-x-0 top-14 flex-col gap-1 rounded-2xl border border-line/60 bg-white/95 p-2 shadow-lg lg:static lg:flex lg:flex-row lg:border-none lg:bg-transparent lg:p-0 lg:shadow-none'
            }
          >
            {links.map(([id, icon, text], i) => (
              <a
                key={id}
                href={'#' + id}
                aria-current={active === id ? 'location' : undefined}
                onClick={() => setOpen(false)}
                className={
                  'flex items-center gap-1 whitespace-nowrap rounded-md px-4 py-2 text-label lg:rounded-full lg:px-2 xl:px-4 ' +
                  (active === id ? 'bg-soft text-deep' : 'hover:bg-panel lg:text-muted')
                }
              >
                <Icon name={icon} fill={!i} className="hidden text-base lg:inline-block" />
                {text}
              </a>
            ))}
          </nav>
          <button
            onClick={() => {
              setOpen(false)
              onLookup()
            }}
            className="rounded-full border border-line bg-white px-2 py-1 text-tiny text-primary hover:bg-panel lg:px-6 lg:py-2 lg:text-label"
          >
            Tra cứu
          </button>
          <button
            aria-label={open ? 'Đóng menu' : 'Mở menu điều hướng'}
            aria-controls="menu"
            aria-expanded={open}
            className="round size-8 hover:bg-panel lg:hidden"
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? 'close' : 'menu'} className="text-lg" />
          </button>
        </div>
      </div>
    </header>
  )
}

export function Hero() {
  const [index, setIndex] = useState(0)
  const touch = useRef<React.Touch | null>(null)
  const move = (step: number) => setIndex((i) => (i + step + slides.length) % slides.length)
  return (
    <section aria-label="Giới thiệu" className="relative overflow-hidden bg-primary">
      <div
        className="flex touch-pan-y motion-safe:transition-transform motion-safe:duration-[240ms] motion-safe:ease-out"
        style={{ transform: 'translateX(-' + index * 100 + '%)' }}
        onTouchStart={(event) => {
          touch.current = event.touches[0]
        }}
        onTouchEnd={(event) => {
          if (!touch.current) return
          const end = event.changedTouches[0]
          const dx = end.clientX - touch.current.clientX
          if (Math.abs(dx) > Math.max(40, Math.abs(end.clientY - touch.current.clientY))) move(dx < 0 ? 1 : -1)
        }}
      >
        {slides.map((slide, i) => {
          const Title = i ? 'h2' : 'h1'
          return (
            <div key={slide.image + i} className="relative w-full shrink-0" inert={index !== i}>
              <img
                src={photo(slide.image)}
                alt={slide.alt}
                fetchPriority={i ? 'low' : 'high'}
                className="h-72 w-full object-cover lg:h-[580px]"
              />
              <div className="absolute inset-0 flex items-center bg-gradient-to-t from-primary/95 via-primary/75 to-primary/45 text-white lg:bg-gradient-to-r lg:to-primary/20">
                <div className="mx-auto w-full max-w-7xl px-12 pb-4 pt-16 lg:px-20 lg:pb-12 lg:pt-28">
                  <div className="flex max-w-2xl flex-col gap-1 lg:gap-4">
                    <span className="w-fit rounded-full bg-white px-2.5 py-0.5 text-tiny text-primary lg:px-3 lg:py-1 lg:text-caption">
                      {slide.tag}
                    </span>
                    <Title className="text-balance text-hero lg:text-display">
                      <span className="lg:hidden">{slide.mobile}</span>
                      <span className="hidden lg:inline">{slide.title}</span>
                    </Title>
                    <p className="hidden text-pretty lg:block">{slide.text}</p>
                    {!i && (
                      <a
                        href="#booking-section"
                        className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-caption text-primary hover:bg-panel lg:px-6 lg:py-3 lg:text-label"
                      >
                        Đặt lịch ngay <Icon name="arrow_downward" className="hidden text-base lg:inline-block" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <Arrows label="Ảnh" variant="hero" onMove={move} />
      <div className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 gap-2 lg:flex">
        {slides.map((s, i) => (
          <button
            key={s.image + i}
            onClick={() => setIndex(i)}
            aria-label={'Xem ảnh ' + (i + 1)}
            aria-pressed={index === i}
            className={'h-2 rounded-full transition-all ' + (index === i ? 'w-7 bg-white' : 'w-2 bg-white/50')}
          />
        ))}
      </div>
    </section>
  )
}
