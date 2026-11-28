import preset from '@ecommerce/web-kit/tailwind-preset'
import type { Config } from 'tailwindcss'

export default {
  presets: [preset],
  content: ['./index.html', './src/**/*.{vue,ts}', '../web-kit/src/**/*.{vue,ts}'],
} satisfies Config
