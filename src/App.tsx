import { lazy, Suspense, useEffect, useState } from 'react'
import { useBooking } from './useBooking'
import { Header, Hero } from './components/Header'
import { Gallery, Footer } from './components/Gallery'
import { BookingSection } from './components/Booking'
import { Account } from './components/Account'

const Admin = lazy(() => import('./Admin'))

export default function App() {
  const [token, setToken] = useState('')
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
      if (!token && data?.type === 'open-notice' && /^\d+$/.test(data.id)) {
        history.replaceState(null, '', '/admin/?notice=' + data.id)
        setAccount(true)
      }
    }
    navigator.serviceWorker?.addEventListener('message', receive)
    return () => {
      links.forEach(link => link.remove())
      navigator.serviceWorker?.removeEventListener('message', receive)
    }
  }, [token, account])

  if (token) return (
    <Suspense fallback={<p role="status" className="page">Đang tải trang quản lý…</p>}>
      <Admin token={token} exit={message => {
        if (!message) history.replaceState(null, '', '/')
        setToken('')
        setNotice(message)
        setAccount(!!message)
      }} />
    </Suspense>
  )

  return <Storefront account={account} open={() => setAccount(true)} notice={notice}
    close={() => {
      if (location.pathname.startsWith('/admin')) history.replaceState(null, '', '/')
      setAccount(false)
      setNotice('')
    }}
    manage={value => {
      history.replaceState(null, '', '/admin/' + (location.pathname.startsWith('/admin') ? location.search : ''))
      setToken(value)
    }} />
}

function Storefront({ account, open, close, manage, notice }: {
  account: boolean; open(): void; close(): void; manage(token: string): void; notice: string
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
    </>
  )
}
