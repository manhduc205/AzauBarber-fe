import { shop } from '../content'

const links = () => [
  {
    name: 'Zalo',
    href: shop.zalo,
    icon: (
      <svg viewBox="0 0 40 40" className="size-9" aria-hidden="true">
        <path fill="#0068ff" d="M20 4C10 4 2 10.6 2 19c0 4.3 2.1 8 5.8 10.8L6 36l7.7-3C26 36 38 29 38 19 38 10.6 30 4 20 4Z"/>
        <text x="20" y="24" fill="white" fontFamily="Arial, sans-serif" textAnchor="middle" fontWeight="bold" fontSize="14" letterSpacing="-.7">Zalo</text>
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: shop.facebook,
    icon: (
      <svg viewBox="0 0 24 24" className="size-7" aria-hidden="true">
        <path fill="#0866ff" d="M24 12a12 12 0 1 0-13.875 11.854V15.47H7.078V12h3.047V9.356c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953h-1.513c-1.49 0-1.956.925-1.956 1.874V12h3.328l-.532 3.469h-2.796v8.385A12 12 0 0 0 24 12Z"/>
      </svg>
    ),
  },
  {
    name: 'TikTok',
    href: shop.tiktok,
    icon: (
      <svg viewBox="0 0 26 26" className="size-7" aria-hidden="true">
        <defs>
          <path id="music-note" d="M14 2h3.7a6 6 0 0 0 5.6 5.8v3.8a9.5 9.5 0 0 1-5.6-1.9v7.2a7 7 0 1 1-7.9-7V14a3.1 3.1 0 1 0 4.2 2.9Z"/>
        </defs>
        <use href="#music-note" fill="#00e5ed" x="-1" y="-.7" />
        <use href="#music-note" fill="#ff2353" x="1" y=".7" />
        <use href="#music-note" fill="#101014" />
      </svg>
    ),
  },
]

export function SocialLinks() {
  return links().map(({ name, href, icon }) => (
    <a
      key={name}
      href={href}
      aria-label={name}
      title={name}
      target="_blank"
      rel="noopener noreferrer"
      className="round size-11 bg-white shadow-sm transition-transform hover:shadow-lg focus-visible:outline-white motion-safe:hover:-translate-y-1"
    >
      {icon}
    </a>
  ))
}
