/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--color-canvas)',
        surface: {
          DEFAULT: 'var(--color-surface)',
          subtle: 'var(--color-surface-subtle)',
          muted: 'var(--color-surface-muted)',
          strong: 'var(--color-surface-strong)',
        },
        content: {
          DEFAULT: 'var(--color-content)',
          muted: 'var(--color-content-muted)',
          subtle: 'var(--color-content-subtle)',
          inverse: 'var(--color-content-inverse)',
        },
        line: {
          DEFAULT: 'var(--color-line)',
          strong: 'var(--color-line-strong)',
        },
        action: {
          DEFAULT: 'var(--color-action)',
          strong: 'var(--color-action-strong)',
          emphasis: 'var(--color-action-emphasis)',
          accent: 'var(--color-action-accent)',
          soft: 'var(--color-action-soft)',
          subtle: 'var(--color-action-subtle)',
          muted: 'var(--color-action-muted)',
        },
        warning: {
          DEFAULT: 'var(--color-warning)',
          subtle: 'var(--color-warning-subtle)',
          muted: 'var(--color-warning-muted)',
          content: 'var(--color-warning-content)',
        },
        danger: {
          content: 'var(--color-danger-content)',
        },
      },
      fontFamily: {
        sans: ['var(--font-family-body)'],
      },
      fontSize: {
        xs: ['var(--font-size-caption)', { lineHeight: 'var(--line-height-body)' }],
        sm: ['var(--font-size-small)', { lineHeight: 'var(--line-height-body)' }],
        base: ['var(--font-size-body)', { lineHeight: 'var(--line-height-body)' }],
        lg: ['var(--font-size-title)', { lineHeight: 'var(--line-height-snug)' }],
        xl: ['var(--font-size-title)', { lineHeight: 'var(--line-height-snug)' }],
        '2xl': ['var(--font-size-heading)', { lineHeight: 'var(--line-height-tight)' }],
        '3xl': ['var(--font-size-display)', { lineHeight: 'var(--line-height-tight)' }],
      },
      lineHeight: {
        snug: 'var(--line-height-snug)',
        body: 'var(--line-height-body)',
      },
      spacing: {
        touch: 'var(--size-touch)',
        'calendar-month': 'var(--size-calendar-month)',
        gutter: 'var(--space-gutter)',
        'card-sm': 'var(--space-card-sm)',
        card: 'var(--space-card)',
        'card-lg': 'var(--space-card-lg)',
        section: 'var(--space-section)',
      },
      gridTemplateColumns: {
        calendar: 'repeat(7,minmax(var(--size-touch),1fr))',
      },
    },
  },
  plugins: [],
}
