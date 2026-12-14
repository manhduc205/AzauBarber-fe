const type = (size, line, weight, tracking = 0) => [
  size + 'px',
  { lineHeight: line + 'px', fontWeight: weight, letterSpacing: tracking + 'px' },
]

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#142B6F',
        soft: '#DCE1FF',
        deep: '#001550',
        ink: '#1B1B20',
        muted: '#454650',
        line: '#D5D8E2',
        panel: '#F5F6FA',
        surface: '#EEF0F6',
        hover: '#E3E6F0',
        success: '#15803D',
        warning: '#FEF3C7',
        amberink: '#92400E',
        error: '#BA1A1A',
      },
      borderRadius: { sm: '6px', md: '12px', lg: '16px' },
      fontSize: {
        display: type(40, 48, 800, -0.5),
        hero: type(28, 36, 800, -0.25),
        heading: type(28, 36, 700, -0.25),
        subheading: type(22, 30, 700, -0.15),
        title: type(18, 26, 700),
        subtitle: type(16, 24, 600),
        body: type(14, 20, 400),
        number: type(14, 20, 600),
        label: type(14, 20, 600, 0.1),
        caption: type(12, 16, 600, 0.2),
        tiny: type(11, 14, 500, 0.2),
      },
    },
  },
}
