import { useRef, useState } from 'react'
import { photo, shop, styles, stylePhotos, work, workExtras } from '../content'
import { Arrows, Icon } from './Common'
import { SocialLinks } from './SocialLinks'
import { PhotoViewer, type Album } from './PhotoViewer'

export function Gallery({ portfolio = false }: { portfolio?: boolean }) {
  const [album, setAlbum] = useState<Album>()
  function openStyle(i: number) {
    const style = styles[i]
    const photos = stylePhotos(style)
    // Với mẫu chỉ có một ảnh, người xem có thể lướt tiếp qua các ảnh bìa.
    setAlbum(photos.length > 1
      ? { photos, start: 0, label: style.name }
      : { photos: styles.map(item => item.image), start: i, label: 'Kiểu tóc' })
  }

  function openWork(cover: string) {
    const photos = work.flatMap(image => [image, ...(workExtras.get(image) ?? [])])
    setAlbum({ photos, start: photos.indexOf(cover), label: 'Dấu ấn Barber' })
  }
  const rail = useRef<HTMLDivElement>(null)
  function move(step: number) {
    const el = rail.current!
    if (el.children.length < 2) return
    const max = el.scrollWidth - el.clientWidth
    const width = (el.children[1] as HTMLElement).offsetLeft
    const next = el.scrollLeft + step * width
    const left = step < 0 && el.scrollLeft < 1 ? max : step > 0 && el.scrollLeft >= max - 1 ? 0 : next
    el.scrollTo({ left, behavior: 'smooth' })
  }
  const label = portfolio ? 'Ảnh thực tế' : 'Kiểu tóc'
  return (
    <section
      id={portfolio ? 'our-work' : 'hairstyles-section'}
      className={'page ' + (portfolio ? 'pb-8 lg:pb-12' : '')}
    >
      <h2 className="block-title mb-2 lg:mb-6">{portfolio ? 'Our Work – Dấu ấn Barber' : 'Kiểu tóc hot trend'}</h2>
      <div className="relative">
        {(portfolio ? work : styles).length > 1 && <Arrows label={label} onMove={move} variant="gallery" />}
        <div
          ref={rail}
          className={'rail relative flex snap-x snap-mandatory gap-2 pb-1 ' + (portfolio ? 'lg:gap-4' : '')}
        >
          {portfolio
            ? work.map((image, i) => (
                <button type="button" aria-label={'Xem ảnh Dấu ấn Barber ' + (i + 1)}
                  onClick={() => openWork(image)} key={image + i}
                  className="w-64 shrink-0 snap-start overflow-hidden rounded-lg border border-line lg:w-[23.7%]"
                >
                  <img
                    alt={'Mẫu tóc minh họa ' + (i + 1)}
                    loading="lazy"
                    className="h-64 w-full object-cover lg:h-72"
                    src={photo(image)}
                  />
                </button>
              ))
            : styles.map((style, i) => (
                <article key={style.image + i}
                  className="relative w-36 shrink-0 snap-start overflow-hidden rounded-lg border border-line lg:w-[15.4%]">
                  <div className="relative">
                    <img src={photo(style.image)} alt={'Kiểu tóc ' + style.name}
                      className="h-32 w-full object-cover lg:h-40" loading="lazy" />
                    {!!style.extraImages?.length && <span
                      className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2 py-0.5 text-tiny text-white">
                      {style.extraImages.length + 1} ảnh
                    </span>}
                  </div>
                  <div className="break-words p-1 lg:p-2">
                    <h3 className="text-label lg:text-subtitle">
                      <button type="button" onClick={() => openStyle(i)} aria-label={'Xem ảnh ' + style.name}
                        className="text-left after:absolute after:inset-0 hover:text-primary">{style.name}</button>
                    </h3>
                    <p className="text-tiny text-muted lg:mt-1 lg:text-caption">
                      <span className="lg:hidden">{style.shortText || style.description}</span>
                      <span className="hidden lg:block">{style.description}</span>
                    </p>
                  </div>
                </article>
              ))}
        </div>
      </div>
      {album && <PhotoViewer album={album} close={() => setAlbum(undefined)} />}
    </section>
  )
}

export function Footer() {
  return (
    <footer id="footer-map-section" className="bg-primary text-white lg:mt-12">
      <div className="mx-auto grid max-w-7xl gap-4 px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 lg:grid-cols-12 lg:gap-8 lg:px-6 lg:py-8">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="flex flex-col gap-1 text-body">
            <h2 className="text-title uppercase">{shop.name}</h2>
            <p className="opacity-90">
              {shop.address}, Việt Nam<span className="lg:hidden"> · {shop.hours}</span>
            </p>
            <p className="hidden opacity-85 lg:block">Giờ phục vụ: {shop.hours} (Tất cả các ngày trong tuần)</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-label max-[360px]:gap-1.5 max-[360px]:text-caption lg:gap-3">
            <a
              href={'tel:' + shop.phone}
              className="round h-11 gap-1.5 bg-white px-4 text-primary shadow-sm hover:bg-soft focus-visible:outline-white max-[360px]:px-2"
            >
              <Icon name="call" className="text-lg" />
              {shop.phone}
            </a>
            <SocialLinks />
          </div>
          <p className="hidden text-caption opacity-75 lg:block">
            © {new Date().getFullYear()} {shop.name} · Đặt lịch giữ chỗ miễn phí
          </p>
        </div>
        <div className="overflow-hidden rounded-lg border border-white/20 bg-white lg:col-span-7">
          <iframe
            src={shop.mapEmbed}
            title={'Bản đồ ' + shop.name}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
            className="block h-60 w-full border-0 lg:h-64"
          />
          <a
            href={shop.maps}
            target="_blank"
            rel="noopener noreferrer"
            className="center min-h-11 gap-2 text-label text-primary hover:bg-soft focus-visible:-outline-offset-2"
          >
            <Icon name="directions" className="text-lg" />
            <span className="lg:hidden">Xem Google Maps</span>
            <span className="hidden lg:inline">Xem chỉ đường trên Google Maps</span>
          </a>
        </div>
      </div>
    </footer>
  )
}
