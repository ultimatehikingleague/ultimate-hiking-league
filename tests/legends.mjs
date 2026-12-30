// Local PGlite only. Run after installing the v001 catalog with the combined preview fixtures.
export async function check(db, assert) {
  const rows = async sql => (await db.query(sql)).rows
  const won = async () => rows("select code,season,earned_at,version from uhl_awards.earned where code like 'uhl-le-%' and hiker_id=6 order by 1")
  const first = await won()
  assert.equal(first.length,10)
  assert(first.every(x=>x.season===0))
  await db.exec('select uhl_awards.backfill_legends()')
  assert.deepEqual(await won(),first)
  const catalog=await rows("select code,labels,difficulty from uhl_awards.catalog where category='legends' and published")
  assert.equal(catalog.length,10)
  for(const entry of catalog){
    assert.equal(entry.difficulty,5)
    assert.equal(Object.keys(entry.labels).length,35)
    for(const text of Object.values(entry.labels)){
      for(const field of ['title','requirements','description','family'])assert(text[field].trim())
      assert.deepEqual(text.requirements.match(/[0-9]+/g).sort(),entry.labels.en.requirements.match(/[0-9]+/g).sort())
      assert.deepEqual(text.requirements.match(/≥|\bkm\/h|\bkm\b|\bhm\b/g),entry.labels.en.requirements.match(/≥|\bkm\/h|\bkm\b|\bhm\b/g))
    }
  }
  assert.equal((await rows("select jsonb_array_length(public.uhl_achievements('de')) n"))[0].n,145)
  console.log('10 lifetime, replay, 350 rules, 145 entries OK')
  await db.exec('begin')
  try {
    const insert=values=>db.exec('insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,time_text,verified,record_status) '+values)
    const active=async()=> (await rows("select right(code,3) id from uhl_awards.earned where code like 'uhl-le-%' and hiker_id=8 order by code")).map(r=>r.id)
    await insert(`values(2656,8,'2026-01-01',399,19228,'30:00',true,'verified'),
      (51001,8,'2026-01-02',150,4999,'30:00:01',true,'verified'),
      (51002,8,'2026-01-03',149,5000,null,true,'verified'),
      (51003,8,'2026-01-04',150,5000,'30:00',false,'pending')`)
    assert.deepEqual(await active(),[])
    await db.exec("update records set verified=true,record_status='verified' where id=51003")
    assert.deepEqual(await active(),['b01','b02'])
    await insert("select 52000+i,8,date '2026-01-05'+i,50,3000,null,true,'verified' from generate_series(1,6)i")
    assert.deepEqual(await active(),['b01','b02'])
    await insert("values(52007,8,'2026-01-12',50,3000,null,true,'verified')")
    assert.deepEqual(await active(),['b01','b02','b03'])
    await insert("values(52008,8,'2026-04-01',100,2000,null,true,'verified'),(52009,8,'2026-07-01',100,2000,null,true,'verified'),(52010,8,'2025-10-01',100,2000,null,true,'verified')")
    assert(!(await active()).includes('a02'))
    await insert("values(52011,8,'2026-10-01',100,2000,null,true,'verified')")
    assert((await active()).includes('a02'))
    console.log('2656, exact single conditions, missing time, unrounded speed, 10 hikes, quarter boundaries OK')
  } finally {await db.exec('rollback')}
}
