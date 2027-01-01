'use client'
import {useEffect,useState} from 'react'
import {evidenceLocation, type Kind} from '../lib/private-evidence'
import {supabase} from '../lib/supabase'
import {ActivityOriginal} from '../components/ActivityImportPreview'
import type {SubmittedActivity} from '../lib/activity/compare'
import {privateScreenshotPaths,privateScreenshotPrefix,screenshotBucket} from '../lib/activity/screenshot-proof'
import {screenshotProofPrefix,screenshotProofUrls} from '../lib/activity/screenshot'
export type RecordCorrection = {
  proposed_distance_km?: number | null
  description: string | null
  id: number
  record_id: number
  hiker_id: number
  user_id: string | null
  activity_name: string | null
  activity_date: string | null
  official_distance_km: number | null
  actual_distance_km: number | null
  proposed_time_text: string | null
  elevation_gain: number | null
  country: string | null
  location: string | null
  record_source: string | null
  notes: string | null
  admin_note: string | null
  proof_url: string | null
  status: string | null
  created_at: string | null
  reviewed_at: string | null
}

type Context = {
 record: Record<string,string|number|null>;name:string;photo:string|null;owner:boolean;device:string|null;event:string|null;official:number|null
 submission:(SubmittedActivity & {id:number;proof_image_url:string;user_id:string;record_source:string})|null
 version:string;locked:boolean
}
type Edition={id:number;title:string;city:string;event_date:string;event_distances:{id:number;distance_km:number;label:string}[]}
const fields=[
 ['custom_title','Titel','activity_name'],['custom_description','Beschreibung','description'],
 ['activity_date','Datum','activity_date'],['custom_location','Ort','location'],['custom_country','Land','country'],
 ['distance_km','Distanz (km)','actual_distance_km'],['time_text','Gesamtzeit','proposed_time_text'],
 ['elevation_gain','Aufstieg (hm)','elevation_gain'],['record_source','Quelle / Veranstalter','record_source']
] as const
const input='min-w-0 w-full rounded-xl border border-white/15 bg-stone-950 p-2 text-sm text-white disabled:opacity-60'
const btn='rounded-xl border border-amber-300/40 px-4 py-2 text-sm text-amber-200 disabled:opacity-50'
function FileView({bucket,path,index}:{bucket:string;path:string;index:number}){
 const [download,setDownload]=useState(false)
 const [url,setUrl]=useState(''),[error,setError]=useState(false),[pdf,setPdf]=useState(false)
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 async function open(){
  try{
   const {data}=await supabase.storage.from(bucket).download(path)
   if(!data)throw Error()
   const safe=['application/pdf','image/jpeg','image/webp','image/png'].includes(data.type)
   setDownload(!safe)
   setPdf(data.type==='application/pdf');setUrl(URL.createObjectURL(safe?data:new Blob([data],{type:"application/octet-stream"})));setError(false)
  }catch{setError(true)}
 }
 return <div><button className={btn} onClick={()=>url?setUrl(''):open()}>Nachweis {index+1} · {path.split('.').pop()?.toUpperCase()} {url?'schließen':'öffnen'}</button>
 {error&&<p role="alert">Nachweis technisch nicht verfügbar oder Zugriff verweigert.</p>}
 {url&&download&&<a href={url} download="Nachweis.bin">Originaldatei herunterladen</a>}
 {url&&!download&&<><a className="ml-3 text-amber-200" target="_blank" rel="noopener noreferrer" href={url}>Vergrößern ↗</a>
 {pdf?<iframe title="Nachweis" className="h-96 w-full" src={url}/>:<img className="max-h-96 max-w-full" src={url} alt="Leistungsnachweis"/>}</>}</div>
}
export function PrivateEvidence({reference,owner,kind}:{reference:string;owner:string;kind:Kind}) {
 if(!reference)return <p>Kein Nachweis hinterlegt.</p>
 const refs=reference.startsWith(screenshotProofPrefix)?screenshotProofUrls(reference):[reference]
 if(!refs.length)return <p>Nachweis technisch nicht verfügbar.</p>
 return <>{refs.map((src,i)=>{
   const loc=evidenceLocation(src,kind,owner)
   return loc ? <FileView key={loc.bucket+loc.path} {...loc} index={i}/> : <p key={i}>Nachweis technisch nicht verfügbar.</p>
 })}</>
}
export function Proofs({reference,owner,original}:{reference?:string|null;owner:string;original?:Context['submission']}){
 if(!reference)return <p>{original?'Kein Originalnachweis verfügbar.':'Keine zusätzlichen Nachweise eingereicht.'}</p>
 if(reference.startsWith('activity-original:')&&original)return <><p>1 Importdatei</p><ActivityOriginal id={original.id} submission={original}/></>
 if(reference.startsWith('garmin-activity:'))return <p>1 Garmin-API-Nachweis · keine separate Datei</p>
 let paths:string[]=[],bucket='record-proofs'
 if(reference.startsWith(privateScreenshotPrefix)){bucket=screenshotBucket;paths=privateScreenshotPaths(reference,owner)}
 else if(reference.startsWith('correction-private:')){
  bucket='correction-proofs';const key=reference.slice(19)
  if(key.startsWith(owner+'/')&&!key.includes('..'))paths=[key]
 }else if(!original && reference.includes('/record-proofs/record-corrections/')){
  const loc=evidenceLocation(reference,'record',owner)
  if(loc?.path.startsWith('record-corrections/')){bucket='correction-proofs';paths=[loc.path]}
 }else return <PrivateEvidence reference={reference} owner={owner} kind="record"/>
 return paths.length?<><p>Dateien · {paths.length}</p>{paths.map((path,i)=><FileView key={path} path={path} index={i} bucket={bucket}/>)}</>:<p>Nachweis technisch nicht verfügbar.</p>
}
export function ArchivedProofs({request:c}:{request:RecordCorrection}){
 const [ctx,setCtx]=useState<Context|null>()
 return <details onToggle={async e=>{
   if(e.currentTarget.open&&!ctx){
    const {data}=await supabase.rpc('uhl_correction_context',{request_id:c.id})
    setCtx(data||null)
   }
 }}>
 <summary className="cursor-pointer py-3 text-amber-200">Leistungsnachweise</summary>
 <strong>Ursprüngliche Nachweise</strong>
 {ctx===undefined?' Wird geladen…':!ctx?' Original nicht verfügbar.':<>
 <p>{ctx.submission?.record_source||ctx.record.record_source} {ctx.device}</p>
 {ctx.submission?<Proofs reference={ctx.submission.proof_image_url} original={ctx.submission} owner={ctx.submission.user_id}/>:<p>{ctx.record.garmin_verified?'Garmin-API · keine separate Datei':'Keine Originaldatei eindeutig verknüpft.'}</p>}</>}
 <strong>Nachweise zum Antrag</strong><Proofs reference={c.proof_url} owner={c.user_id||''}/>
 </details>
}
export default function CorrectionCard({request:c,done}:{request:RecordCorrection;done:(status:string,note:string)=>void}){
 const [ctx,setCtx]=useState<Context>(),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const [patch,setPatch]=useState<Record<string,string|number|null>>({}),[note,setNote]=useState(c.admin_note||'')
 const [mode,setMode]=useState('keep'),[query,setQuery]=useState(''),[events,setEvents]=useState<Edition[]>([]),[distance,setDistance]=useState('')
 useEffect(()=>{let active=true
 supabase.rpc('uhl_correction_context',{request_id:c.id}).then(({data,error})=>{
 if(!active)return
 if(error||!data)setError('Antrag oder Record nicht verfügbar. Bitte neu laden.')
 else setCtx(data)
 });return ()=>{active=false}},[c.id])
 useEffect(()=>{
 if(!ctx||mode!=='event')return
 let active=true
 const t=setTimeout(async()=>{
 let q=supabase.from('events_master').select('id,title,city,event_date,event_distances(id,distance_km,label)').order('event_date',{ascending:false}).limit(50)
 q=query.trim()?q.ilike('title','%'+query.trim()+'%'):q.eq('event_date',String(patch.activity_date||ctx.record.activity_date))
 const {data,error}=await q
 if(active){setEvents(data||[]);setError(error?'Kalender nicht verfügbar.':'')}
 },200)
 return ()=>{active=false;clearTimeout(t)}
 },[ctx,query,mode,patch.activity_date])
 if(!ctx)return <p>{error||'Antrag wird geladen…'}</p>
 const r=ctx.record,sub=ctx.submission
 const event=events.find(e=>e.event_distances.some(d=>String(d.id)===distance))
 const proposed={...c,actual_distance_km:c.actual_distance_km??c.proposed_distance_km}
 const changes={...patch}
 if(mode==='private'){changes.event_master_id=null;changes.event_distance_id=null}
 if(mode==='event'&&event){changes.event_master_id=event.id;changes.event_distance_id=Number(distance)}
 async function decide(approve:boolean){
 if(!window.confirm(approve?'Nur die ausgewählten Änderungen verbindlich übernehmen?':'Antrag ablehnen?'))return
 setBusy(true);setError('')
 try{
 const {error}=await supabase.rpc('uhl_decide_correction',{request_id:c.id,expected:ctx!.version,patch:approve?changes:{},note,approve})
 if(error)setError(error.message)
 else done(approve?'approved':'rejected',note)
 }catch{setError('Speichern fehlgeschlagen. Stand erneut laden.')}finally{setBusy(false)}
 }
 return <article className="space-y-5 rounded-3xl border border-white/10 bg-[#181819] p-4 text-sm text-stone-200 md:p-6">
 <header className="flex flex-wrap items-center gap-3">{ctx.photo&&<img src={ctx.photo} className="size-14 rounded-full object-cover" alt=""/>}
 <div><a className="text-xl font-bold text-amber-200 break-words" href={'/'+c.hiker_id}>{ctx.name||'Profilname nicht verfügbar – Zuordnung prüfen'} ↗</a>
 <div>Hiker-ID {c.hiker_id} · Record-ID {c.record_id} · Antrag #{c.id}</div>
 <div className="text-stone-400">{c.created_at&&new Date(c.created_at).toLocaleString('de-DE',{timeZone:'Europe/Berlin',timeZoneName:'short'})}</div></div></header>
 {!ctx.owner&&<p className="text-amber-300">Kontozuordnung prüfen. Profil und Absender nicht eindeutig verknüpft.</p>}
 <p className="rounded-xl bg-black/30 p-3 break-words">{c.notes||'Keine Anmerkung'}</p>
 <h3 className="text-lg font-bold">Bestehender Eintrag und Antrag</h3>
 <p>Nur ausgewählte Felder werden übernommen. Leere Antragswerte bleiben unverändert.</p>
 {ctx.locked&&<p className="text-amber-200">Import geschützt · Messwerte, Quelle und Datum bleiben erhalten.</p>}
 {fields.map(([key,label,source])=>{
 const old=r[key],next=proposed[source],changed=next!=null&&String(next).trim()!==''&&String(next)!==String(old??'')
 const locked=ctx.locked&&['distance_km','time_text','elevation_gain','record_source','activity_date'].includes(key)
 const selected=key in patch
 function put(v:string|null|undefined){const p={...patch};if(v===undefined)delete p[key];else p[key]=v;setPatch(p)}
 return <div key={key} className="grid items-center gap-2 border-t border-white/10 pt-3 md:grid-cols-3">
 <div><strong>{label}</strong><div className="break-words text-stone-400">Bisher · {old??'Nicht hinterlegt'}</div></div>
 <div className="break-words">{changed?<span className="text-amber-200">{old==null||old===''?'Neu hinzugefügt':'Geändert'} · {next}</span>:'Unverändert'}</div>
 {!locked&&<div className="space-y-2"><select className={input} aria-label={label+' Entscheidung'} value={!selected?'keep':patch[key]===null?'delete':'edit'} onChange={e=>put(e.target.value==='keep'?undefined:e.target.value==='delete'?null:String(changed?next:old??''))}>
 <option value="keep">Beibehalten</option><option value="edit">{changed?'Übernehmen / bearbeiten':'Bearbeiten'}</option>
 {!['distance_km','activity_date'].includes(key)&&old!=null&&<option value="delete">Ausdrücklich löschen</option>}</select>
 {selected&&patch[key]!==null&&<input className={input} aria-label={label} type={key==='activity_date'?'date':'text'} value={patch[key]??''} onChange={e=>put(e.target.value)}/>}
 {selected&&patch[key]===null&&<span className="text-red-300">Zur Löschung vorgesehen</span>}</div>}
 </div>})}
 <section className="space-y-3 rounded-xl bg-black/25 p-4"><h3 className="text-lg font-bold">Veranstaltungszuordnung</h3>
 <p>Bisher · {ctx.event|| (r.event_id?'Historische Veranstaltung '+r.event_id:'Private Wanderung')} {ctx.official&&' · '+ctx.official+' km'}</p>
 <p>Beantragte offizielle Distanz · {c.official_distance_km==null?'Keine Angabe':c.official_distance_km+' km'}</p>
 <select aria-label="Zuordnung" className={input} value={mode} onChange={e=>{setMode(e.target.value);setDistance('')}}>
 <option value="keep">Zuordnung beibehalten</option><option value="event">Veranstaltung aus Kalender wählen</option>
 {!!(r.event_master_id||r.event_id)&&<option value="private">Als private Wanderung führen</option>}</select>
 {mode==='event'&&<><input aria-label="Kalendersuche" placeholder="Am Leistungsdatum oder nach Titel suchen" className={input} value={query} onChange={e=>{setQuery(e.target.value);setDistance('');setEvents([])}}/>
 <select aria-label="Veranstaltung und Distanz" className={input} value={distance} onChange={e=>setDistance(e.target.value)}>
 <option value="">Veranstaltung und Distanz wählen</option>{events.flatMap(e=>e.event_distances.map(d=><option key={d.id} value={d.id}>{e.event_date} · {e.title} · {e.city} · {d.distance_km} km {d.label}</option>))}</select>
 {event&&<p>{event.title} · {event.event_date} · {event.event_distances.find(d=>String(d.id)===distance)?.distance_km} km offiziell</p>}
 {event&&event.event_date!==(patch.activity_date||r.activity_date)&&<p className="text-amber-300">Abweichendes Veranstaltungsdatum prüfen.</p>}</>}
 </section>
 <h3 className="text-lg font-bold">Leistungsnachweise</h3>
 <div className="grid gap-3 md:grid-cols-2"><section className="space-y-2 rounded-xl bg-black/30 p-4"><strong>Ursprüngliche Nachweise</strong>
 <p>Quelle · {sub?.record_source||r.record_source||'Unbekannt'} {ctx.device}</p>
 {sub?<Proofs reference={sub.proof_image_url} original={sub} owner={sub.user_id}/>:<p>{r.garmin_verified?'1 Garmin-API-Nachweis · keine separate Datei verknüpft.':'Keine technisch abrufbaren Originalnachweise eindeutig verknüpft.'}</p>}</section>
 <section className="space-y-2 rounded-xl bg-black/30 p-4"><strong>Neue Nachweise</strong><Proofs reference={c.proof_url} owner={c.user_id||''}/></section></div>
 <textarea className={input} aria-label="Administrative Begründung" placeholder="Administrative Begründung" value={note} onChange={e=>setNote(e.target.value)}/>
 {error&&<p role="alert" className="text-red-300">{error}</p>}
 <div className="flex flex-wrap gap-3"><button className={btn} disabled={busy||!Object.keys(changes).length||(mode==='event'&&!event)||Object.values(patch).some(v=>typeof v==='string'&&!v.trim())} onClick={()=>decide(true)}>Auswahl genehmigen</button>
 <button className={btn} disabled={busy} onClick={()=>decide(false)}>Ablehnen</button></div>
 </article>
}
