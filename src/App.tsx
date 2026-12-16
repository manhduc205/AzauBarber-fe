import { lazy, Suspense, useEffect, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { forgetDevice } from './adminSession'
import { useBooking } from './useBooking'
import { Header, Hero } from './components/Header'
import { Gallery, Footer } from './components/Gallery'
import { BookingSection } from './components/Booking'
import { Account } from './components/Account'

const Admin = lazy(() => import('./Admin'))

export default function App({ signedIn }: { signedIn: boolean }) {
  const [admin, setAdmin] = useState(signedIn)
  const [account, setAccount] = useState(/^\/admin\/?$/.test(location.pathname))
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!location.pathname.startsWith('/admin')) return
    const links = [['manifest', '/admin.webmanifest'], ['apple-touch-icon', '/admin-180.png']].map(([rel, href]) => {
      const link = document.createElement('link')
      link.rel = rel
      link.href = href
      document.head.appendChild(link)
      return link
    })
    const receive = ({ data }: MessageEvent) => {
      if (!admin && data?.type === 'open-notice' && /^\d+$/.test(data.id)) {
        history.replaceState(null, '', '/admin/?notice=' + data.id)
        setAccount(true)
      }
    }
    navigator.serviceWorker?.addEventListener('message', receive)
    return () => {
      links.forEach(link => link.remove())
      navigator.serviceWorker?.removeEventListener('message', receive)
    }
  }, [admin, account])

  if (admin) return (
    <>
      <Suspense fallback={<p role="status" className="page">Đang tải trang quản lý…</p>}>
        <Admin exit={message => {
          void forgetDevice()
          if (!message) history.replaceState(null, '', '/')
          setAdmin(false)
          setNotice(message)
          setAccount(!!message)
        }} />
      </Suspense>
      <Analytics />
    </>
  )

  return <Storefront account={account} open={() => setAccount(true)} notice={notice}
    close={() => {
      if (location.pathname.startsWith('/admin')) history.replaceState(null, '', '/')
      setAccount(false)
      setNotice('')
    }}
    manage={() => {
      history.replaceState(null, '', '/admin/' + (location.pathname.startsWith('/admin') ? location.search : ''))
      setAdmin(true)
    }} />
}

function Storefront({ account, open, close, manage, notice }: {
  account: boolean; open(): void; close(): void; manage(): void; notice: string
}) {
  const booking = useBooking()
  return (
    <>
      <Header onLookup={open} />
      <main id="top">
        <Hero />
        <BookingSection b={booking} />
        <Gallery />
        <Gallery portfolio />
      </main>
      <Footer />
      {account && (
        <Account phone={booking.phone} close={close} manage={manage} notice={notice} refresh={booking.refresh} />
      )}
      <Analytics />
    </>
  )
}
