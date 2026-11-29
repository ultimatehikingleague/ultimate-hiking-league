import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Ultimate European Hiking League',
    short_name: 'Ultimate',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    icons: [
      { src: '/icons/ultimate-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/ultimate-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/ultimate-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
