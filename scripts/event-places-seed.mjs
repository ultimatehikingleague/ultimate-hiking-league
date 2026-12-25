import { readFileSync } from 'node:fs'
const points = JSON.parse(readFileSync(new URL('../app/events/centres.json', import.meta.url)))
console.log('begin;\ninsert into public.event_places(country_code,city,latitude,longitude,source) values')
console.log(
  Object.entries(points)
    .map(([key, [lat, lon]]) => {
      const [country, city] = key.split('|')
      // ASCII-only SQL survives clipboard tools that misinterpret UTF-8 bytes.
      const utf8 = Buffer.from(city, 'utf8').toString('hex')
      return `('${country}',convert_from(decode('${utf8}','hex'),'UTF8'),${lat},${lon},'GeoNames cities500 2026-12-25 CC BY 4.0')`
    })
    .join(',\n'),
)
console.log('on conflict do nothing;\ncommit;')
