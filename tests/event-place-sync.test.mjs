import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

test('Explorer reuses places, follows edits and keeps historical locations', { skip: !process.env.PGLITE_MODULE }, async () => {
  const { PGlite } = await import(process.env.PGLITE_MODULE)
  const db = new PGlite()
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create table events_master(id bigint primary key,title text,city text,country_code text,event_date date);
      create table event_places(country_code text, city text, latitude float8, longitude float8,
        source text, primary key(country_code, city));
    `)
    const seed = execFileSync(process.execPath, ['scripts/event-places-seed.mjs'], { encoding: 'utf8' })
    assert.equal(Buffer.byteLength(seed), seed.length)
    await db.exec(seed)
    await db.exec(readFileSync('supabase/migrations/20261226_uhl_event_place_sync.sql', 'utf8'))
    await db.exec(readFileSync('supabase/migrations/20261227_uhl_hybrid_places.sql', 'utf8'))
    const rows = async sql => (await db.query(sql)).rows
    await db.exec(`

      insert into events_master values
        (1,'One','Nürnberg','DE',current_date+1),
        (2,'Two','NÜRNBERG','DE',current_date+2),
        (3,'Unknown','Test-Ort','AT',current_date+1),
        (4,'Past','Test-Ort','DE',current_date-2);
    `)
    assert.deepEqual(await rows('select id::int from uhl_geo.unresolved'), [{ id: 3 }])
    assert.equal((await rows("select * from event_places where city='Test-Ort'")).length, 0)
    await db.exec("update events_master set country_code='DE' where id=3")
    assert.deepEqual(await rows('select id::int from uhl_geo.unresolved'), [{ id: 3 }])
    await db.exec("insert into event_places values ('DE','Test-Ort',50.1,10.2,'local import')")
    assert.deepEqual(await rows('select id from uhl_geo.unresolved'), [])
    assert.equal((await rows("select latitude from event_places where city='Test-Ort'"))[0].latitude, 50.1)
    await db.exec("update events_master set city='Nürnberg' where id=3")
    assert.equal((await rows("select * from event_places where city='Nürnberg'")).length, 1)
    assert.equal((await rows("select * from event_places where city='Test-Ort'")).length, 1)
    await db.exec('set role anon')
    await assert.rejects(db.query('select * from uhl_geo.unresolved'), /permission denied/)
  } finally {
    await db.close()
  }
})
