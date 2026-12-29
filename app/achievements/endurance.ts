import designs from './endurance.json'

type Design = {color: string; year?: number[]}
export function endurance(code:string): Design | undefined {
  return Object.hasOwn(designs,code) ? designs[code as keyof typeof designs] : undefined
}

export function yearFor(award:{season:number;date:string}) {
  if (award.season) return award.season
  return Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Berlin'}).format(new Date(award.date)))
}

// Use the approved 2026 original when possible. For other years only its interchangeable date layer changes.
export async function badgeUrl(code:string,emblem:string,year:number) {
  const design=endurance(code)
  if (!design?.year || !year || year===2026) return emblem
  const image=new Image()
  image.src=emblem.replace('/badge.webp','/undated.webp')
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')!
  c.drawImage(image,0,0)
  const [center,width]=design.year
  const y=16+1.6*center,w=1.6*width
  c.font='bold '+Math.round(w*.37)+'px Georgia, serif'
  c.textAlign='center'
  c.textBaseline='middle'
  const foil=c.createLinearGradient(0,y-w*.15,0,y+w*.15)
  foil.addColorStop(0,'#fffbe9')
  foil.addColorStop(.55,design.color)
  foil.addColorStop(1,'#ffecbb')
  c.fillStyle=foil
  c.fillText(String(year),256,y,w)
  return canvas.toDataURL()
}
