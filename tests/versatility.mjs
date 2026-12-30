// Invoke against an isolated, migrated PGlite fixture with empty hiker 8.
export async function check(db, assert) {
  await db.exec("begin;alter table records add column if not exists external_activity_id text")
  try {
    const rows = async sql => (await db.query(sql)).rows
    const wins = async () => (await rows("select right(code,3) id from uhl_awards.earned where hiker_id=8 and code like 'uhl-ve-%' order by code")).map(x=>x.id)
    const add = values => db.exec("insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,verified,record_status,external_activity_id) "+values)
    await add(`values (2656,8,'2026-01-01',399,19228,true,'verified',null),
      (12001,8,'2026-01-02',100,1999,true,'verified','a'),
      (12002,8,'2026-01-02',100,1999,true,'verified','a'),
      (12003,8,'2026-01-03',74,3000,true,'verified',null),
      (12004,8,'2026-01-04',150,3000,false,'pending',null)`)
    assert.deepEqual(await wins(),[])
    await add("select 12100+n,8,date '2026-01-05',5,600,true,'verified',null from generate_series(1,17)n")
    assert.deepEqual(await wins(),[])
    await add("values(12200,8,'2026-01-06',5,599,true,'verified',null)")
    assert.deepEqual(await wins(),[])
    await db.exec("update records set elevation_gain=600 where id=12200")
    assert.deepEqual(await wins(),['a01'])
    await add("values(12201,8,'2026-01-07',100,2000,true,'verified',null),(12202,8,'2026-01-08',75,3000,true,'verified',null)")
    assert.deepEqual(await wins(),['a01','b01','b02','c01'])
    await add("select 12300+n,8,date '2026-01-09',150,2000,true,'verified',null from generate_series(1,10)n")
    assert.deepEqual(await wins(),['a01','b01','b02','c01','c02','c03','c04','c05'])
    await add("select 12400+n,8,date '2026-01-10',10,0,true,'verified',null from generate_series(1,18)n")
    assert.ok((await wins()).includes('d01'))
    assert.equal((await rows("select count(*) n from uhl_awards.catalog where category='versatility' and published and (select count(*) from jsonb_object_keys(labels))=35"))[0].n,12)
    console.log('Versatility thresholds, 2656, duplicates, verification, season, translations OK')
  } finally { await db.exec('rollback') }
}
