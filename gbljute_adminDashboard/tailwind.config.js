/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Backgrounds */
        base: 'var(--bg-base)',
        muted: 'var(--bg-muted)',
        subtle: 'var(--bg-subtle)',

        /* Text */
        primaryText: 'var(--text-primary)',
        secondaryText: 'var(--text-secondary)',
        mutedText: 'var(--text-muted)',
        heading: 'var(--text-heading)',
        inverseText: 'var(--text-inverse)',

        /* Surfaces */
        surfaceForeground: 'var(--surface-foreground)',
        surfaceCard: 'var(--surface-card)',
        surfaceElevated: 'var(--surface-elevated)',

        /* Borders */
        borderDefault: 'var(--border-default)',
        borderStrong: 'var(--border-strong)',

        /* Accent */
        accent: 'var(--accent-primary)',
        accentHover: 'var(--accent-primary-hover)',
        accentMuted: 'var(--accent-primary-muted)',

        /* Sidebar */
        sidebar: {
          DEFAULT: 'var(--sidebar-bg)',
          hover: 'var(--sidebar-hover)',
          active: 'var(--sidebar-active)',
          text: 'var(--sidebar-text)',
          textActive: 'var(--sidebar-text-active)',
        },

        /* Status */
        success: 'var(--status-success)',
        error: 'var(--status-error)',
        warning: 'var(--status-warning)',
      },
      fontSize: {
        xs: 'var(--text-size-xs)',
        sm: 'var(--text-size-sm)',
        base: 'var(--text-size-base)',
        lg: 'var(--text-size-lg)',
        xl: 'var(--text-size-xl)',
        '2xl': 'var(--text-size-2xl)',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
      },
    },
  },
  plugins: [],
};
