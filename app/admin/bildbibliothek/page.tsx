'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { supabase } from '@/app/lib/supabase'
import { calendarPhotoLicenses, type CalendarPhoto } from '@/app/lib/event-calendar-preview-photos'

import { calendarImageBrowserCacheSeconds, calendarPrivateImageBucket as bucket, calendarPublicImageBucket } from '@/app/lib/calendar-image-storage'
const maxBytes = 245760
const field = 'w-full rounded-xl border border-white/15 bg-[#202120] px-3 py-2 text-sm'
const button = 'rounded-xl border border-white/20 px-4 py-2 text-sm font-medium hover:bg-white/10 disabled:opacity-50'

type Status = 'draft' | 'approved' | 'disabled'
type Kind = 'place' | 'region' | 'landscape' | 'standard'
type Tag = { kind: Kind; country: string; city: string; region: string; category: string; season: string }
type Asset = {
  prefer_local?: boolean
  webp_hash?: string | null
  id: string
  title: string
  author: string
  license: CalendarPhoto['license']
  source_url: string
  rights_evidence: string
  edits: string
  status: Status
  tags: Tag[]
}
type Coverage = { city: string; country: string; country_code: string; region: string; event_count: number; has_place_photo: boolean }
const states: Record<Status,string> = { draft: 'Entwurf', approved: 'Freigegeben', disabled: 'Deaktiviert' }
const kinds: Record<Kind,string> = { place: 'Ort', region: 'Region', landscape: 'Landschaftskategorie', standard: 'UHL-Standardmotiv' }
const seasons = { '': 'Ganzjährig', spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' }
const newTag: Tag = { kind: 'place', country: '', city: '', region: '', category: '', season: '' }
const newAsset: Asset = { id: '', title: '', author: '', license: 'CC0 1.0', source_url: '', rights_evidence: '', edits: '', status: 'draft', tags: [] }

const ownAsset: Asset = { ...newAsset, status:'approved',license:'UHL',prefer_local:true,tags:[newTag],rights_evidence:'UHL-Eigenaufnahme' }
const regionNames = new Intl.DisplayNames(['de'],{type:'region'})

async function optimizePhoto(file: File) {
  if (!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type) || file.size > 20 * 1024 * 1024) {
    throw Error('Bitte JPEG, PNG, AVIF oder WebP mit höchstens 20 MB auswählen.')
  }
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    for (const limit of [960, 800, 640]) {
      const scale = Math.min(1, limit / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.82, 0.7, 0.58]) {
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', quality))
        if (blob?.type === 'image/webp' && blob.size <= maxBytes) return blob
      }
    }
    throw Error('Das Bild konnte nicht als WebP unter 240 KiB gespeichert werden.')
  } finally { image.close() }
}

function normalized(value: string) {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase()
}

export default function BildbibliothekPage() {
  const [authorized,setAuthorized] = useState(false)
  const [loaded,setLoaded] = useState(false)
  const [assets,setAssets] = useState<Asset[]>([])
  const [coverage,setCoverage] = useState<Coverage[]>([])
  const [asset,setAsset] = useState<Asset>(ownAsset)
  const own = asset.license.startsWith('UHL')
  const tag = asset.tags[0] ?? newTag
  const countries = [...new Set(coverage.map(r=>r.country_code).filter(c=>/^[A-Z]{2}$/.test(c)))].sort((a,b)=>regionNames.of(a)!.localeCompare(regionNames.of(b)!,'de'))
  const cities = coverage.filter(r=>r.country_code===tag.country)
  const matches = cities.filter(r=>normalized(r.city)===normalized(tag.city))
  const [reset,setReset]=useState(0)
  function start(next: Asset) {
    previewRevision.current++
    setAsset(next)
    setFile(null)
    setReset(x=>x+1)
    setMessage('')
    setRightsConfirmed(false)
    setPreview('')
    document.getElementById('editor')?.scrollIntoView({block:'start'})
  }
  const [file,setFile] = useState<File | null>(null)
  const [preview,setPreview] = useState('')
  const [query,setQuery] = useState('')
  const [status,setStatus] = useState('')
  const [kind,setKind] = useState('')
  const [season,setSeason] = useState('')
  const [missingOnly,setMissingOnly] = useState(false)
  const [coverageQuery,setCoverageQuery] = useState('')
  const [place,setPlace] = useState({ city: '', country: '', region: '', category: '' })
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const [rightsConfirmed,setRightsConfirmed] = useState(false)
  const previewRevision = useRef(0)

  async function loadLibrary() {
    const library: Asset[] = []
    const places: Coverage[] = []
    for (let start=0;;start+=250) {
      const {data,error} = await supabase.from('calendar_images')
        .select('*, tags:calendar_image_tags(kind,country,city,region,category,season)')
        .order('id').range(start,start+249)
      if (error) throw Error(error.message)
      library.push(...(data as Asset[]))
      if (data.length<250) break
    }
    for (let start=0;;start+=250) {
      const {data,error} = await supabase.rpc('calendar_image_coverage').range(start,start+249)
      if (error) throw Error(error.message)
      places.push(...(data as Coverage[]))
      if (data.length<250) break
    }
    setAssets(library)
    setCoverage(places)
  }

  useEffect(() => {
    async function init() {
      try {
        const { data } = await supabase.rpc('calendar_images_admin')
        if (data === true) {
          setAuthorized(true)
          await loadLibrary()
        }
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Bildbibliothek konnte nicht geladen werden.')
      } finally { setLoaded(true) }
    }
    void init()
  }, [])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const visible = useMemo(() => assets.filter(entry =>
    (!status || entry.status===status) &&
    ((!kind && !season) || entry.tags.some(tag => (!kind || tag.kind===kind) && (!season || tag.season===season))) &&
    normalized([entry.title, entry.author,entry.license, ...entry.tags.flatMap(tag => [tag.city,tag.country,tag.region,tag.category])].join(' ')).includes(normalized(query)),
  ), [assets,kind,query,season,status])
  const visibleCoverage = coverage.filter(row => (!missingOnly || !row.has_place_photo) &&
    normalized([row.city,row.country,row.country_code,row.region].join(' ')).includes(normalized(coverageQuery)))
  const covered = coverage.filter(row => row.has_place_photo).length

  function updateTag(index: number, tag: Tag) {
    setAsset(current => ({ ...current, tags: current.tags.map((item,i) => i===index ? tag : item) }))
  }

  async function edit(entry: Asset) {
    start(entry)
    const revision = previewRevision.current
    const { data } = await supabase.storage.from(bucket).createSignedUrl(`${entry.id}.webp`, 60)
    if (data && revision === previewRevision.current) setPreview(data.signedUrl)
  }

  async function save(form: FormEvent<HTMLFormElement>) {
    form.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    const id = asset.id || crypto.randomUUID()
    const object = `${id}.webp`
    let hash = asset.webp_hash
    let optimized: Blob | undefined
    let uploaded = false
    let committed = false
    try {
      if (own && matches.length>1 && !tag.region) throw Error('Bitte die Region des Orts auswählen.')
      if (!asset.id) {
        if (!file) throw Error('Bitte eine Bilddatei auswählen.')
        const image = optimized = await optimizePhoto(file)
        hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await image.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
        const duplicate = assets.find(a=>a.webp_hash===hash)
        if(duplicate) throw Error('Bild bereits vorhanden: '+duplicate.title+' – bitte die vorhandene Zuordnung bearbeiten.')
        const {error} = await supabase.storage.from(bucket).upload(object,image,{contentType:'image/webp',upsert:false})
        if (error) throw Error(error.message)
        uploaded = true
      }
      const source = new URL(own ? 'https://www.ultimatehikingleague.com/' : asset.source_url)
      if (source.protocol!=='https:' || source.username || source.password) throw Error('Bitte eine öffentliche HTTPS-Originalquelle ohne Zugangsdaten eintragen.')
      const publicStorage = supabase.storage.from(calendarPublicImageBucket)
      if (asset.id && asset.status !== 'approved') {
        const {error} = await publicStorage.remove([object])
        if (error) throw Error(error.message)
      }
      const { tags, ...fields } = asset
      const {error} = await supabase.rpc('calendar_image_save',{p_id:id,p_asset:{...fields,source_url:source.href,webp_hash:hash,rights_confirmed:rightsConfirmed},p_tags:tags})
      if (error) throw Error(error.message)
      committed = true
      if (asset.status === 'approved') {
        const published = uploaded ? false : (await publicStorage.exists(object)).data
        if (!published) {
          const original = optimized ? {data:optimized,error:null} : await supabase.storage.from(bucket).download(object)
          if (original.error) throw Error(original.error.message)
          const {error} = await publicStorage.upload(object, original.data, {
            contentType: 'image/webp',
            cacheControl: String(calendarImageBrowserCacheSeconds),
            upsert: false,
          })
          if (error) throw Error(error.message)
        }
      }
      await loadLibrary()
      await edit({ ...asset,id,webp_hash:hash,source_url:source.href })
      setMessage('Bild und Zuordnungen gespeichert.')
    } catch (error) {
      // Storage policy preserves files if an uncertain database response was actually committed.
      if (uploaded && !committed) await supabase.storage.from(bucket).remove([object])
      if (committed) {
        setAsset(current => ({ ...current, id }))
        setFile(null)
      }
      setMessage(error instanceof Error ? error.message : 'Speichern fehlgeschlagen.')
    } finally { setBusy(false) }
  }

  async function savePlace(form: FormEvent<HTMLFormElement>) {
    form.preventDefault()
    const {error} = await supabase.from('calendar_image_places').upsert({
      city:normalized(place.city), country:place.country.trim().toUpperCase(),
      region:normalized(place.region), category:normalized(place.category),
    })
    if (error) { setMessage(error.message); return }
    try { await loadLibrary(); setMessage('Ortsprofil gespeichert.') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Abdeckung konnte nicht geladen werden.') }
  }

  if (!loaded || !authorized) return <div className="min-h-screen bg-[#141312] p-6 text-stone-100">
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold">Bildbibliothek</h1>
      <p className="mt-3">{!loaded ? 'Wird geladen …' : 'Nur für Administratoren oder Migration noch nicht verfügbar.'}</p>
    </div>
  </div>

  return (
    <div className="min-h-screen bg-[#141312] text-stone-100 [color-scheme:dark]">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">Bildbibliothek</h1>
          <Link href="/admin" className={button}>Zur Administration</Link>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <section className="min-w-0 space-y-3">
            <h2 className="text-xl font-semibold">Bilder und Freigaben</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <label>Suche<input className={field} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Bildtitel, Ort, Urheber …" /></label>
              <label>Status<select className={field} value={status} onChange={e=>setStatus(e.target.value)}><option value="">Alle Status</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Zuordnung<select className={field} value={kind} onChange={e=>setKind(e.target.value)}><option value="">Alle Zuordnungen</option>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Jahreszeit<select className={field} value={season} onChange={e=>setSeason(e.target.value)}><option value="">Alle Jahreszeiten</option>{Object.entries(seasons).filter(([k])=>k).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} className={button+' text-amber-200'} onClick={()=>start(ownAsset)}>+ UHL-Bild</button>
              <button type="button" disabled={busy} className={button} onClick={()=>start(newAsset)}>Externes Bild</button>
            </div>
            <ul className="max-h-[34rem] divide-y divide-white/10 overflow-auto">
              {visible.map(entry=><li key={entry.id}><button type="button" disabled={busy} onClick={()=>void edit(entry)} className="flow-root w-full px-2 py-3 text-left hover:bg-white/5">
                 {entry.status==='approved' && <img loading="lazy" alt="" className="float-left mr-3 h-12 w-16 rounded-lg object-cover" src={supabase.storage.from(calendarPublicImageBucket).getPublicUrl(entry.id+'.webp').data.publicUrl}/>}
                <strong className="break-words">{entry.title}</strong><span className="block text-sm text-stone-300">{states[entry.status]} · {entry.license} · {entry.tags.length} Zuordnungen</span>
              </button></li>)}
            </ul>
            {!visible.length && <p className="text-sm text-stone-300">Keine Bilder für diese Auswahl.</p>}
          </section>
          <form id="editor" onSubmit={save} className="order-first lg:order-last scroll-mt-4 min-w-0 space-y-4 rounded-2xl border border-white/10 p-4 sm:p-5">
            <fieldset disabled={busy} className="min-w-0 space-y-4">
            <h2 className="text-xl font-semibold">{asset.id?'Bild bearbeiten':own?'UHL-Bild hochladen':'Externes Bild'}</h2>
            {preview && <img src={preview} alt={asset.title || 'Bildvorschau'} className="max-h-56 w-full rounded-xl object-contain" />}
            {!asset.id && <label className="block">Bilddatei<input key={reset} required type="file" accept="image/jpeg,image/png,image/webp,image/avif" className={field} onChange={e=>{setPreview('');setFile(e.target.files?.[0]??null)}} /></label>}
            {own ? <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>Land<input className={field} required list="countries" placeholder="DE" pattern="[A-Z]{2}" maxLength={2} value={tag.country} onChange={e=>updateTag(0,{...newTag,country:e.target.value.toUpperCase()})}/></label>
                <datalist id="countries">{countries.map(c=><option key={c} value={c}>{regionNames.of(c)}</option>)}</datalist>
                <label>Ort<input className={field} required maxLength={160} list="cities" placeholder="Ort wählen oder eingeben" value={tag.city} onChange={e=>{
                  const city=e.target.value
                  const rows=cities.filter(r=>normalized(r.city)===normalized(city))
                  updateTag(0,{...tag,city,region:rows.length===1?rows[0].region:''})
                }}/></label>
                <datalist id="cities">{cities.map((r,i)=><option key={i} value={r.city}>{r.region}</option>)}</datalist>
                {(matches.length>1||tag.region)&&<label>Region<input className={field} required list="regions" value={tag.region} onChange={e=>updateTag(0,{...tag,region:e.target.value})}/><datalist id="regions">{matches.map(r=><option key={r.region}>{r.region}</option>)}</datalist></label>}
                <label>Fotograf / Urheber<input required className={field} maxLength={300} value={asset.author} onChange={e=>setAsset({...asset,author:e.target.value})}/></label>
                <label>Bildnachweis / Titel<input required className={field} maxLength={300} value={asset.title} onChange={e=>setAsset({...asset,title:e.target.value})}/></label>
                <label>Bildrechte<select className={field} value={asset.license} onChange={e=>setAsset({...asset,license:e.target.value as Asset['license'],rights_evidence:e.target.value==='UHL'?'UHL-Eigenaufnahme':''})}><option value="UHL">Eigene Aufnahme</option><option value="UHL Rights">Nutzungsrechte vorhanden</option></select></label>
                {asset.id && <label>Status<select className={field} value={asset.status} onChange={e=>setAsset({...asset,status:e.target.value as Status})}>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
              </div>
              {asset.license==='UHL Rights'&&<label className="block">Interner Rechtenachweis<textarea className={field} required maxLength={4000} value={asset.rights_evidence} onChange={e=>setAsset({...asset,rights_evidence:e.target.value})}/></label>}
              <label className="block text-sm text-amber-200"><input type="checkbox" checked={!!asset.prefer_local} onChange={e=>setAsset({...asset,prefer_local:e.target.checked})}/> Bei passendem Ort bevorzugen</label>
              {asset.status==='approved'&&<label className="block text-sm"><input type="checkbox" required checked={rightsConfirmed} onChange={e=>setRightsConfirmed(e.target.checked)}/> Kommerzielle Nutzung und Bildbearbeitung sind erlaubt.</label>}
            </> : <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>Bildtitel<input required maxLength={300} className={field} value={asset.title} onChange={e=>setAsset({...asset,title:e.target.value})} /></label>
              <label>Urheber<input required maxLength={300} className={field} value={asset.author} onChange={e=>setAsset({...asset,author:e.target.value})} /></label>
              <label>Lizenz<select className={field} value={asset.license} onChange={e=>setAsset({...asset,license:e.target.value as Asset['license']})}>{Object.keys(calendarPhotoLicenses).filter(k=>!k.startsWith("UHL")).map(license=><option key={license}>{license}</option>)}</select></label>
              <label>Freigabestatus<select className={field} value={asset.status} onChange={e=>setAsset({...asset,status:e.target.value as Status})}>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            </div>
            <a className="block text-sm underline" href={calendarPhotoLicenses[asset.license]}>Lizenzbedingungen öffnen</a>
            <label className="block">Originalquelle<input required type="url" pattern="https://.*" maxLength={2000} className={field} value={asset.source_url} onChange={e=>setAsset({...asset,source_url:e.target.value})} /></label>
            <label className="block">Nachweis der Nutzungsberechtigung<textarea required maxLength={4000} className={field} value={asset.rights_evidence} onChange={e=>setAsset({...asset,rights_evidence:e.target.value})} /></label>
            <label className="block">Zusätzliche Bildbearbeitungen<textarea maxLength={2000} className={field} value={asset.edits} onChange={e=>setAsset({...asset,edits:e.target.value})} /></label>
            {asset.status==='approved' && <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" required checked={rightsConfirmed} onChange={e=>setRightsConfirmed(e.target.checked)} />
              Kommerzielle Nutzung und erforderliche Bearbeitungen anhand des Nachweises geprüft.
            </label>}
            <div className="space-y-3">
              <h3 className="font-semibold">Zuordnungen</h3>
              {asset.tags.map((tag,index)=><fieldset key={index} className="grid gap-2 rounded-xl border border-white/10 p-3 sm:grid-cols-2">
                <legend className="px-1 text-sm">Zuordnung {index+1}</legend>
                <label>Art<select className={field} value={tag.kind} onChange={e=>updateTag(index,{...newTag,kind:e.target.value as Kind})}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
                {(tag.kind==='place'||tag.kind==='region')&&<label>Land (ISO-Code)<input required pattern="[A-Za-z]{2}" maxLength={2} className={field} value={tag.country} onChange={e=>updateTag(index,{...tag,country:e.target.value})} /></label>}
                {tag.kind==='place'&&<label>Ort<input required maxLength={160} className={field} value={tag.city} onChange={e=>updateTag(index,{...tag,city:e.target.value})} /></label>}
                {(tag.kind==='place'||tag.kind==='region')&&<label>Region<input required={tag.kind==='region'} maxLength={160} className={field} value={tag.region} onChange={e=>updateTag(index,{...tag,region:e.target.value})} /></label>}
                {(tag.kind==='region'||tag.kind==='landscape')&&<label>Landschaftskategorie<input required={tag.kind==='landscape'} maxLength={100} className={field} value={tag.category} onChange={e=>updateTag(index,{...tag,category:e.target.value})} /></label>}
                {(tag.kind==='place'||tag.kind==='landscape')&&<label>Jahreszeit<select className={field} value={tag.season} onChange={e=>updateTag(index,{...tag,season:e.target.value})}>{Object.entries(seasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
                <button type="button" className={button} onClick={()=>setAsset({...asset,tags:asset.tags.filter((_,i)=>i!==index)})}>Zuordnung entfernen</button>
              </fieldset>)}
              <button type="button" className={button} disabled={asset.tags.length>=100} onClick={()=>setAsset({...asset,tags:[...asset.tags,{...newTag}]})}>Zuordnung hinzufügen</button>
            </div>
            </>}
            <button disabled={busy} className={button+' w-full bg-gradient-to-b from-amber-100 to-amber-300 text-stone-950'}>{busy?'Wird gespeichert …':own&&!asset.id?'Bild hochladen':'Speichern'}</button>
            {asset.id&&<button type="button" className={button} onClick={()=>start(ownAsset)}>Weiteres UHL-Bild</button>}
            {message && <p role="status" className="text-amber-100">{message}</p>}
            </fieldset>
          </form>
        </div>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Ortsabdeckung</h2>
          <p>{covered} von {coverage.length} Orten mit freigegebenem Ortsbild · {coverage.length-covered} ohne eigenes Bild</p>
          <div className="flex flex-wrap gap-3">
            <label>Ort oder Land suchen<input value={coverageQuery} className={field} onChange={e=>setCoverageQuery(e.target.value)} /></label>
            <label className="self-end"><input type="checkbox" checked={missingOnly} onChange={e=>setMissingOnly(e.target.checked)} /> Nur ohne Ortsbild</label>
          </div>
          <ul className="max-h-72 divide-y divide-white/10 overflow-auto">
            {visibleCoverage.map((row,index)=><li key={`${row.country_code}-${row.city}-${row.region}-${index}`} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>{row.city} · {row.country} {row.region&&`· ${row.region}`} · {row.event_count} Events</span>
              <span>{row.has_place_photo?'Ortsbild vorhanden':'Ortsbild fehlt'}</span>
              <button type="button" className={button} onClick={()=>setPlace({city:row.city,country:row.country_code,region:row.region,category:''})}>Ortsprofil eintragen</button>
            </li>)}
          </ul>
          <form onSubmit={savePlace} className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-2">
            <h3 className="font-semibold sm:col-span-2">Ortsprofil für automatische Regional- und Landschaftszuordnung</h3>
            <label>Ort<input required maxLength={160} className={field} value={place.city} onChange={e=>setPlace({...place,city:e.target.value})} /></label>
            <label>Land (ISO-Code)<input required pattern="[A-Za-z]{2}" maxLength={2} className={field} value={place.country} onChange={e=>setPlace({...place,country:e.target.value})} /></label>
            <label>Region<input maxLength={160} className={field} value={place.region} onChange={e=>setPlace({...place,region:e.target.value})} /></label>
            <label>Landschaftskategorie<input maxLength={100} className={field} value={place.category} onChange={e=>setPlace({...place,category:e.target.value})} /></label>
            <button className={button}>Ortsprofil speichern</button>
          </form>
        </section>
      </div>
    </div>
  )
}
