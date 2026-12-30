import { useId, useMemo, useState } from 'react'
import { hikeCountries } from '../lib/hikeCountries'

export default function HikeCountry({ locale, label, value, change }: {
  locale: string; label: string; value: string; change: (code: string) => void
}) {
  const id = useId()
  const [query, search] = useState('')
  const [open, show] = useState(false)
  const options = useMemo(() => {
    const lang = locale === 'cnr' ? 'sr-Latn' : locale
    const names = new Intl.DisplayNames([lang, 'en'], {type: 'region'})
    return hikeCountries.map(code => ({code, name: names.of(code) || code}))
      .sort((a,b) => a.name.localeCompare(b.name,lang))
  }, [locale])
  const fold = (s:string) => s.trim().toLocaleLowerCase(locale).normalize('NFD').replace(/\p{M}/gu,'')
  const results = options.filter(o => !query || fold(o.name).includes(fold(query)) || fold(o.code)===fold(query))
  const choose = (code:string) => { change(code); search(''); show(false) }
  return <div onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}
    onKeyDown={e=>{if(e.key==='Escape')show(false)}}>
    <label htmlFor={id} className="mb-2 block text-sm font-medium text-stone-200">{label} *</label>
    <input id={id} required autoComplete="off" type="search" aria-expanded={open} aria-controls={id+'-options'}
      role="combobox" value={options.find(o=>o.code===value)?.name ?? query}
      onFocus={()=>show(true)} onClick={()=>show(true)}
      onChange={e=>{change('');search(e.target.value);show(true)}}
      onKeyDown={e=>{
        if(e.key==='Enter' && open){e.preventDefault();const match=results.find(o=>fold(o.code)===fold(query)||fold(o.name)===fold(query)) ?? (results.length===1 ? results[0] : undefined);if(match)choose(match.code)}
        if(e.key==='ArrowDown'){e.preventDefault();show(true);document.getElementById(id+'-options')?.querySelector('button')?.focus()}
      }}
      className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-white"/>
    <div role="listbox" id={id+'-options'} hidden={!open} className="max-h-52 overflow-y-auto rounded-xl bg-stone-950">
      {open && results.map(o=><button type="button" key={o.code} role="option" aria-selected={value===o.code}
        className="block min-h-11 w-full px-4 text-left text-white hover:text-amber-300 focus:text-amber-300"
        onMouseDown={e=>e.preventDefault()} onClick={()=>choose(o.code)}>{o.name} · {o.code}</button>)}
    </div>
  </div>
}
