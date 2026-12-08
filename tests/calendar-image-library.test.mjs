import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const migration = new URL('../supabase/migrations/20261218_calendar_image_library.sql', import.meta.url)
const id = number => `00000000-0000-4000-8000-${String(number).padStart(12,'0')}`
const admin = id(200)
const roles = `
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('app.fixture_uid',true),'')::uuid
  $$;
  create table public.admin_users(user_id uuid primary key);
  create table public.events_master(id bigint primary key, slug text, city text, country text, country_code text, event_date date);
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
  alter table storage.objects enable row level security;
  grant usage on schema storage,auth to anon,authenticated;
  grant select,insert,update,delete on storage.objects to anon,authenticated;
  create policy broad_fixture_access on storage.objects for all to anon,authenticated using (true) with check (true);
`

test('calendar image priorities, ambiguity, rights, and private storage', { skip: !process.env.PGLITE_MODULE }, async () => {
  const { PGlite } = await import(process.env.PGLITE_MODULE)
  const db = new PGlite()
  const query = async (sql, params = []) => (await db.query(sql,params)).rows

  try {
    await db.exec(roles)
    await db.exec(await readFile(migration,'utf8'))
    await query('insert into public.admin_users values ($1)',[admin])
    await query("select set_config('app.fixture_uid',$1,false)",[admin])
    await db.exec("insert into public.events_master values (1,'winter','Neustadt','Deutschland','DE','2026-12-29'),(2,'summer','Neustadt','Deutschland','DE','2027-07-12'),(3,'austria','Neustadt','Österreich','AT','2026-12-29'),(4,'unknown','Unbekannt','Deutschland','DE','2026-12-29')")
    const rows = [
      {kind:'standard'},
      {kind:'landscape',category:'Wald'},
      {kind:'landscape',category:'Wald',season:'winter'},
      {kind:'region',country:'DE',region:'Nord'},
      {kind:'place',country:'DE',city:'Neustadt',region:'Nord'},
      {kind:'place',country:'DE',city:'Neustadt',region:'Nord',season:'winter'},
      {kind:'place',country:'AT',city:'Neustadt',region:'West'},
      {kind:'place',country:'DE',city:'Neustadt',region:'Nord',season:'winter'},
    ]
    const metadata = { status:'approved',title:'Fixture',author:'Example',license:'CC0 1.0',source_url:'https://example.invalid/photo',rights_evidence:'Fixture proof',rights_confirmed:true,edits:'Crop' }
    await db.exec('set role authenticated')
    for (let index=0; index<rows.length; index++) {
      const current=id(index+1)
      await query("insert into storage.objects values ('calendar-images',$1)",[current+'.webp'])
      await query('select public.calendar_image_save($1,$2,$3)',[current,JSON.stringify(metadata),JSON.stringify([rows[index]])])
    }
    await db.exec("insert into public.calendar_image_places values ('DE','neustadt','nord','wald'),('AT','neustadt','west','wald')")
    const photo = async slug => (await query('select * from public.calendar_event_photos(array[$1])',[slug]))[0]
    const winter = await photo('winter')
    assert.equal(winter.priority,2)
    assert.ok([id(6),id(8)].includes(winter.image_id))
    assert.deepEqual(await photo('winter'),winter)
    const otherWinter = winter.image_id===id(6) ? id(8) : id(6)
    await query('select public.calendar_image_save($1,$2,$3)',[winter.image_id,JSON.stringify({...metadata,license:'CC BY-SA 4.0'}),JSON.stringify([rows[5]])])
    assert.equal((await photo('winter')).image_id,otherWinter)
    await query('select public.calendar_image_save($1,$2,$3)',[winter.image_id,JSON.stringify(metadata),JSON.stringify([rows[5]])])
    assert.equal((await photo('summer')).image_id,id(5))
    assert.equal((await photo('austria')).image_id,id(7))
    assert.equal((await photo('unknown')).priority,7)
    assert.equal(winter.rights_evidence,undefined)
    const cover = await query('select * from public.calendar_image_coverage()')
    assert.equal(cover.filter(row=>row.has_place_photo).length,2)

    await query("insert into public.calendar_event_image_context values (1,'','',$1)",[id(1)])
    assert.equal((await photo('winter')).priority,1)
    await query('delete from public.calendar_event_image_context where event_id=1')
    await db.exec("insert into public.calendar_image_places values ('DE','neustadt','süd','wald')")
    assert.equal((await photo('winter')).priority,7)
    await db.exec("insert into public.calendar_event_image_context values (1,'nord','',null)")
    assert.equal((await photo('winter')).image_id,winter.image_id)
    for (const number of [5,6,8]) {
      await query('select public.calendar_image_save($1,$2,$3)',[id(number),JSON.stringify({...metadata,status:'disabled'}),JSON.stringify([rows[number-1]])])
    }
    assert.equal((await photo('winter')).priority,4)
    await query('select public.calendar_image_save($1,$2,$3)',[id(4),JSON.stringify({...metadata,status:'disabled'}),JSON.stringify([rows[3]])])
    assert.equal((await photo('winter')).priority,5)
    assert.equal((await query("select * from public.calendar_image_suggestion('Neustadt','DE','nord','wald','2027-07-07','summer')"))[0].priority,6)

    await assert.rejects(query('select public.calendar_image_save($1,$2,$3)',[id(7),JSON.stringify({...metadata,rights_evidence:''}),JSON.stringify([rows[6]])]))
    await assert.rejects(query('select public.calendar_image_save($1,$2,$3)',[id(7),JSON.stringify({...metadata,rights_confirmed:false}),JSON.stringify([rows[6]])]))
    assert.equal((await photo('austria')).image_id,id(7))
    await db.exec("reset role; select set_config('app.fixture_uid','',false); set role anon")
    assert.equal((await query("select name from storage.objects where bucket_id='calendar-images'")).length,4)
    await assert.rejects(query('select * from public.calendar_images'))
    await assert.rejects(query('select * from public.calendar_image_coverage()'))
    await assert.rejects(query("insert into storage.objects values ('calendar-images',$1)",[id(300)+'.webp']))
    await db.exec('reset role; set role authenticated')
    await assert.rejects(query('select public.calendar_image_save($1,$2,$3)',[id(7),JSON.stringify(metadata),JSON.stringify([rows[6]])]))
    assert.equal((await query('select * from public.calendar_images')).length,0)
  } finally { await db.close() }
})

test('public copies require approval and are removed before withdrawing approval', { skip: !process.env.PGLITE_MODULE }, async () => {
  const { PGlite } = await import(process.env.PGLITE_MODULE)
  const db = new PGlite()
  const seasonal = new URL('../supabase/migrations/20261219_calendar_seasonal_fallback.sql', import.meta.url)
  const imageId = id(1)
  const name = imageId + '.webp'
  const asset = {
    status: 'draft', title: 'Fixture', author: 'Example', license: 'CC0 1.0',
    source_url: 'https://example.invalid/photo', rights_evidence: 'Fixture proof', rights_confirmed: true,
  }
  const save = status => db.query('select public.calendar_image_save($1,$2,$3)', [
    imageId, JSON.stringify({ ...asset, status }), JSON.stringify([{ kind: 'standard' }]),
  ])
  const copy = () => db.query("insert into storage.objects values ('calendar-images-public',$1)", [name])
  const resolve = async () => (await db.query("select * from public.calendar_event_photos(array['calendar'])")).rows
  try {
    await db.exec(roles)
    await db.exec(await readFile(migration, 'utf8'))
    await db.exec(await readFile(seasonal, 'utf8'))
    await db.query('insert into public.admin_users values ($1)', [admin])
    await db.query("select set_config('app.fixture_uid',$1,false)", [admin])
    await db.exec("insert into public.events_master values (1,'calendar','Neustadt','Deutschland','DE','2027-01-19')")
    await db.exec('set role authenticated')
    await db.query("insert into storage.objects values ('calendar-images',$1)", [name])
    await save('draft')
    await assert.rejects(copy(), { code: '42501' })
    await save('approved')
    assert.deepEqual(await resolve(), [])
    await copy()
    assert.equal((await resolve())[0].image_id, imageId)
    await assert.rejects(save('disabled'), { code: '23514' })
    await db.exec("reset role; select set_config('app.fixture_uid','',false); set role anon")
    assert.equal((await db.query('select * from storage.objects')).rows.length, 0)
    await assert.rejects(db.exec("insert into storage.objects values ('calendar-images-public','excluded.webp')"), { code: '42501' })
    await db.exec("delete from storage.objects where bucket_id='calendar-images-public'")
    assert.equal((await resolve())[0].image_id, imageId)
    await db.exec('reset role')
    await db.query("select set_config('app.fixture_uid',$1,false)", [admin])
    await db.exec("set role authenticated; delete from storage.objects where bucket_id='calendar-images-public'")
    assert.deepEqual(await resolve(), [])
    await save('disabled')
    await assert.rejects(copy(), { code: '42501' })
    assert.deepEqual((await db.query('select bucket_id from storage.objects')).rows, [{ bucket_id: 'calendar-images' }])
    await save('approved')
    await copy()
    assert.equal((await resolve())[0].image_id, imageId)
  } finally {
    await db.close()
  }
})
