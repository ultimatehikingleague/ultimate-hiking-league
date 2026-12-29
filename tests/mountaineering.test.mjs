import { installSeasonArchive } from './fixtures/season-archive.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test(
  'Mountaineering: eligible climbs, annual repeats, progress and independent intensity',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    const exec = (s) => db.exec(s)
    const val = async (sql) => (await db.query('select ' + sql + ' as v')).rows[0].v
    const list = async () =>
      (await val("public.uhl_achievements('de',1,true)")).filter((a) => a.category === 'mountaineering')
    const item = async (id) => (await list()).find((a) => a.code === 'uhl-mo-' + id)
    const has = async (id) => (await item(id)).awards.length
    try {
      await installSeasonArchive(db)
      for (let file of [
        '20270105_uhl_champion_collection',
        '20270107_uhl_endurance',
        '20270108_uhl_mountaineering',
      ])
        await exec(readFileSync('supabase/migrations/' + file + '.sql', 'utf8'))
      const insert =
        'insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,verified,record_status) values '
      await exec(
        insert +
          `(500,1,'2024-01-01',9.99,599,true,'verified'),
 (501,1,'2024-01-02',4,600,true,'verified_admin_submission'),
 (502,1,'2024-01-03',10,500,true,'verified_elapsed'),
 (503,1,'2024-01-04',20,10000,false,'verified'),
 (504,1,'2024-01-05',20,10000,true,'finisher'),
 (505,1,'2024-01-06',9,7749,true,'verified')`,
      )
      assert.equal((await list()).length, 0)
      await exec(
        "update uhl_awards.catalog set approval='test',published=true where ascent_metric is not null",
      )
      assert.equal((await list()).length, 30)
      assert.equal(await has('a01'), 1)
      assert.equal((await item('a01')).awards[0].value, 8849)
      assert.equal(await has('b07'), 1)
      assert.equal(await has('b08'), 0)
      assert.equal(await has('d01'), 1)
      assert.equal(await has('d02'), 0)
      assert.equal((await item('d03')).progress, 0.5)
      assert.equal((await item('a02')).progress, 8849 / 25000)
      await exec(insert + "(506,1,'2024-02-01',9.99,8849,true,'verified')")
      assert.equal(await has('b08'), 1)
      assert.equal(await has('c01'), 1)
      assert.equal(await has('d02'), 0)
      await exec(insert + "(507,1,'2025-03-04',10,1999,true,'verified')")
      assert.equal(await has('d05'), 1)
      assert.equal(await has('d06'), 0)
      await exec('update records set elevation_gain=2000 where id=507')
      assert.equal(await has('d06'), 1)
      assert.equal((await item('d06')).awards[0].unit, 'hm/km')
      assert.equal((await item('d06')).awards[0].value, 200)
      await exec(insert + "(508,1,'2025-03-05',9,8000,true,'verified')")
      assert.equal(await has('c01'), 2)
      assert.equal((await item('c01')).awards[0].value, 10000)
      assert.equal(await val("public.uhl_owned_award('uhl-mo-c01',2025,'de')->>'unit'"), 'm')
      await exec(insert + "(509,1,'2025-03-06',100,5000000,true,'verified')")
      await exec('select uhl_awards.ascent_backfill();select uhl_awards.ascent_backfill()')
      assert.equal((await list()).filter((a) => a.awards.length).length, 30)
      assert.equal(await has('c01'), 2)
      assert.equal(await val('(select count(*)::int from public.uhl_title_stars(array[1::bigint]))'), 0)
      await exec('delete from records where id=509;update records set verified=false where id=507')
      assert.equal(await has('d06'), 0)
      assert.equal(await has('c01'), 1)
      assert.equal(await has('a01'), 1)
      // Use a single replacement activity for exact threshold probes. No production data.
      await exec('delete from records where id between 500 and 509')
      await exec(
        insert +
          `(510,1,'2025-01-02',10,-200,true,'verified'),
 (511,1,'2025-01-03',10,0,true,'verified'),(512,1,'2025-01-04',10,null,true,'verified'),
 (513,1,'2025-01-05',10,1,true,'verified')`,
      )
      const limits = {
        a: [8849, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000],
        b: [1000, 1500, 2000, 3000, 4000, 5000, 7000, 8849],
        c: [10000, 25000, 50000, 100000, 150000, 250000, 365000],
        d: [50, 75, 100, 125, 150, 200],
      }
      for (const [family, thresholds] of Object.entries(limits)) {
        for (const [index, threshold] of thresholds.entries()) {
          const key = family + '0' + (index + 1)
          const gain = threshold * (family === 'd' ? 10 : 1)
          await exec('update records set elevation_gain=' + (gain - 1) + ' where id=513')
          assert.equal(await has(key), 0, key + ' below')
          await exec('update records set elevation_gain=' + gain + ' where id=513')
          const award = await item(key)
          assert.equal(award.awards.length, 1, key + ' at threshold')
          assert.equal(award.awards[0].value, threshold)
          assert.equal(award.awards[0].season, family === 'c' ? 2025 : 0)
          if (family !== 'c') assert.equal(award.progress, 1)
        }
      }
      await exec('update records set distance_km=10.01,elevation_gain=2001 where id=513')
      assert.equal(await has('d06'), 0)
      await exec('update records set elevation_gain=2002 where id=513')
      assert.equal(await has('d06'), 1)
    } finally {
      await db.close()
    }
  },
)
