'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/app/lib/supabase'

export type EventImageSelectionValue = { region: string; category: string; imageId: string }
export const emptyEventImageSelection: EventImageSelectionValue = { region: '', category: '', imageId: '' }

type Choice = { id: string; title: string }
const field = 'w-full rounded-xl border border-white/10 bg-[#202120] px-3 py-2 text-sm'

export function manualEventSlug(title: string, date: string) {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-${date}`
}

export default function EventImageSelection({ title, city, country, date, value, onChange }: {
  title: string; city: string; country: string | null; date: string
  value: EventImageSelectionValue; onChange: (value: EventImageSelectionValue) => void
}) {
  const [images,setImages] = useState<Choice[]>([])
  const [available,setAvailable] = useState<boolean | null>(null)
  const [suggestion,setSuggestion] = useState<{ key: string; id: string | null } | null>(null)
  const {region,category} = value
  const seed = manualEventSlug(title,date)
  const key = JSON.stringify([city,country,region,category,date,seed])

  useEffect(() => {
    let active = true
    async function load() {
      const choices: Choice[] = []
      for (let start=0;;start+=250) {
        const {data,error} = await supabase.from('calendar_images').select('id,title').eq('status','approved')
          .order('title').order('id').range(start,start+249)
        if (!active) return
        if (error) { setAvailable(false); return }
        choices.push(...data)
        if (data.length<250) break
      }
      setImages(choices)
      setAvailable(true)
    }
    void load()
    return () => {active=false}
  }, [])

  useEffect(() => {
    if (!available || !date) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const {data,error} = await supabase.rpc('calendar_image_suggestion',{
        p_city:city,p_country:country,p_region:region,p_category:category,p_date:date,p_seed:seed,
      }).abortSignal(controller.signal).maybeSingle<{image_id:string}>()
      if (!controller.signal.aborted) setSuggestion({key,id:error?null:data?.image_id??null})
    },250)
    return () => {clearTimeout(timer);controller.abort()}
  }, [available,category,city,country,date,key,region,seed])

  const suggested = suggestion?.key===key ? images.find(image=>image.id===suggestion.id) : undefined
  return <fieldset className="mt-4 grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-2">
    <legend className="px-1 text-sm font-medium">Eventbild (optional)</legend>
    {available === false ? <p className="text-sm text-stone-300 sm:col-span-2">Bildbibliothek ist noch nicht verfügbar. Das Event kann wie gewohnt angelegt werden.</p> : <>
      <label className="text-sm">Region<input maxLength={160} className={field} value={region} onChange={e=>onChange({...value,region:e.target.value})} /></label>
      <label className="text-sm">Landschaftskategorie<input maxLength={100} className={field} value={category} onChange={e=>onChange({...value,category:e.target.value})} /></label>
      <label className="text-sm sm:col-span-2">Bild aus der Bibliothek<select className={field} value={value.imageId} onChange={e=>onChange({...value,imageId:e.target.value})}>
        <option value="">Automatisch zuordnen</option>
        {images.map(image=><option key={image.id} value={image.id}>{image.title}</option>)}
      </select></label>
      {!value.imageId && <p className="text-sm text-stone-300 sm:col-span-2">
        {suggested ? `Automatischer Vorschlag: ${suggested.title}` : 'Die Zuordnung erfolgt nach Ort, Region und Veranstaltungsdatum. Ohne Treffer erscheint das UHL-Standardmotiv.'}
      </p>}
    </>}
  </fieldset>
}
