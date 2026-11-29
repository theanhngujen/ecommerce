import preset from '@ecommerce/web-kit/tailwind-preset'
import type { Config } from 'tailwindcss'

export default {
  presets: [preset],
  content: ['./app/**/*.{vue,js,ts,jsx,tsx}', './layers/*/app/**/*.{vue,ts}', '../web-kit/src/**/*.{vue,ts}'],
} satisfies Config
