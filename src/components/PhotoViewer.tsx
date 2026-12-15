import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react'
import { photo } from '../content'
import { Icon } from './Common'

export type Album = { photos: string[]; start: number; label: string }

type Drag = {
  id: number
  x: number
  y: number
  time: number
  horizontal?: boolean
}

export function PhotoViewer({ album, close }: { album: Album; close: () => void }) {
  const { photos, start, label } = album
  const count = photos.length
  const dialog = useRef<HTMLDialogElement>(null)
  const activePhoto = useRef<HTMLImageElement>(null)
  const drag = useRef<Drag | null>(null)
  const wheel = useRef({ time: 0, delta: 0, moved: false })
  const [position, setPosition] = useState(start)
  const [horizontal, setHorizontal] = useState(false)
  const [pull, setPull] = useState(0)
  const wrap = (n: number) => ((n % count) + count) % count
  const index = wrap(position)

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  // Hai mép ảnh bám theo khung ảnh thật, kể cả khi ảnh dọc có khoảng trống hai bên.
  useLayoutEffect(() => {
    const image = activePhoto.current!
    const viewer = dialog.current!
    function fit() {
      if (image.naturalHeight) viewer.style.setProperty('--photo-ratio', String(image.naturalWidth / image.naturalHeight))
    }
    fit()
    image.addEventListener('load', fit)
    return () => image.removeEventListener('load', fit)
  }, [position])

  function move(step: number, sideways = false) {
    if (count < 2) return
    drag.current = null
    setHorizontal(sideways)
    setPull(0)
    setPosition(p => p + step)
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (count < 2 || event.button !== 0 || !event.isPrimary) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp }
  }

  function slide(event: PointerEvent<HTMLDivElement>, release = false) {
    const start = drag.current
    if (!start || event.pointerId !== start.id) return
    const dx = start.x - event.clientX
    const dy = start.y - event.clientY
    if (start.horizontal === undefined && Math.max(Math.abs(dx), Math.abs(dy)) >= 6) {
      start.horizontal = Math.abs(dx) > Math.abs(dy)
      setHorizontal(start.horizontal)
    }
    const distance = start.horizontal ? dx : dy
    const size = start.horizontal ? event.currentTarget.clientWidth : event.currentTarget.clientHeight
    if (release) {
      const quick = event.timeStamp - start.time < 240
      const threshold = quick ? 24 : Math.min(80, size * 0.15)
      move(Math.abs(distance) >= threshold ? Math.sign(distance) : 0, start.horizontal)
    } else if (start.horizontal !== undefined) {
      setPull(Math.max(-1, Math.min(1, distance / Math.min(360, size * 0.58))))
    }
  }

  function scroll(event: WheelEvent<HTMLDivElement>) {
    if (event.ctrlKey || drag.current || count < 2) return
    const amount = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX
    if (!amount) return
    // Quán tính của trackpad tạo nhiều sự kiện cho cùng một lần vuốt.
    const state = wheel.current
    if (event.timeStamp - state.time > 160 || state.delta * amount < 0) {
      state.delta = 0
      state.moved = false
    }
    state.time = event.timeStamp
    state.delta += event.deltaMode === 0 ? amount : amount * 20
    if (!state.moved && Math.abs(state.delta) >= 36) {
      state.moved = true
      move(Math.sign(state.delta))
    }
  }

  return <dialog ref={dialog} className="photo-viewer" aria-label={label}
    onCancel={e => { e.preventDefault(); close() }}
    onKeyDown={e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault()
        move(e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1)
      }
    }}>
    <button className="viewer-control viewer-close flex" onClick={close} aria-label="Đóng ảnh">
      <Icon name="close" className="text-2xl" />
    </button>
    <div className="viewer-stage" data-dragging={pull !== 0} onWheel={scroll}
      onPointerDown={begin} onPointerMove={e => slide(e)} onPointerUp={e => slide(e, true)}
      onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) move(0, horizontal) }}>
      {/* Giữ ảnh hiện tại và hai ảnh kế bên để lướt cả hai chiều, kể cả qua đầu album. */}
      {(count > 1 ? [0, -1, 1] : [0]).map(offset => {
        const slot = position + offset
        const i = wrap(slot)
        const distance = Math.max(-1, Math.min(1, offset - pull))
        const depth = Math.abs(distance)
        const shift = distance * 34
        const translate = horizontal ? 'translateX' : 'translateY'
        return <img key={slot} ref={offset === 0 ? activePhoto : null} draggable={false} src={photo(photos[i])} aria-hidden={offset !== 0}
          alt={label + ' · ảnh ' + (i + 1)} fetchPriority={offset === 0 ? 'high' : 'low'}
          className="viewer-photo" style={{
            transform: `${translate}(${shift}%) scale(${1 - depth * 0.1})`,
            opacity: 1 - depth,
            filter: `blur(${depth * 9}px)`,
          }} />
      })}
      {count > 1 && <div key={'edges-' + position} className="viewer-edges" aria-hidden="true"
        style={{ opacity: 1 - Math.abs(pull) }}>
        <img alt="" src={photo(photos[wrap(index - 1)])} />
        <img alt="" src={photo(photos[wrap(index + 1)])} />
      </div>}
    </div>
    {count > 1 && <>
      <span className="sr-only" aria-live="polite">{index + 1} / {count}</span>
      <div className="viewer-position" aria-hidden="true">
        {count <= 10 ? photos.map((_, i) => <span key={i} data-active={index === i} />)
          : <progress max={count} value={index + 1} />}
      </div>
      {[-1, 1].map(step => <button key={step} aria-label={step < 0 ? 'Ảnh trước' : 'Ảnh tiếp theo'}
        className={'viewer-control top-1/2 hidden -translate-y-1/2 md:flex ' + (step < 0 ? 'left-5' : 'right-5')}
        onClick={() => move(step)}>
        <Icon name={step < 0 ? 'chevron_left' : 'chevron_right'} className="text-2xl" />
      </button>)}
    </>}
  </dialog>
}
