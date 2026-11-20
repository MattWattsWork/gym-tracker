import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Generates the PNG/ICO app icons from public/icon.svg. Run `npm run icons` after changing the SVG.
// The SVG is a full-bleed square, so padded variants get the same green background.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: '#059669' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#059669' } },
  },
  images: ['public/icon.svg'],
})
