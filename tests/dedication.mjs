import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as read } from 'node:fs'
import { installSeasonArchive } from './fixtures/season-archive.mjs'

test(
  'Dedication: verified evidence, editions, calendar boundaries and replay',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    const sql = (s) => db.exec(s)
    const migrate = (name) =>
      sql(read('supabase/migrations/202701' + name + '.sql', 'utf8'))
    const rows = async (s) => (await db.query(s)).rows
    try {
      await installSeasonArchive(db)
      await migrate('05_uhl_champion_collection')
      await migrate('07_uhl_endurance')
      await migrate('08_uhl_mountaineering')
      await sql(`alter table record_submissions add column proof_image_url text, add column garmin_source_key text;
 alter table hikers add column gender text,add column hide_private_records boolean;
 alter table records add column time_hours numeric,add column external_activity_id text;`)
      await migrate('09_uhl_annual_awards')
      await migrate('10_uhl_personal_bests')
      await migrate('11_uhl_performance')
      await migrate('12_uhl_single_record_eligibility')
      // Before activation, import one history with all activity and event thresholds.
      const insert =
        'insert into records(id,hiker_id,activity_date,distance_km,verified,record_status,event_master_id,external_activity_id) '
      await sql(`insert into events_master(id,title) select i,'Test' from generate_series(15,500)i;
 ${insert}select i+10000,1,'2020-03-01',10,true,'verified',1+(i-1)%500,i::text from generate_series(1,2500)i;
 ${insert}select i+20000,2,'2021-01-01',10,true,'verified',1+(i-1)%24,i::text from generate_series(1,49)i;
 ${insert}values(2656,2,'2021-12-01',399,true,'verified_admin_submission',null,null),
 (2700,2,'2021-04-02',11,true,'verified',1,'1'),(2701,2,'2021-04-01',25,false,'pending',25,null),
 (2702,2,'2021-04-01',10,true,'pending',26,null),(2703,2,'2021-04-01',9,true,'verified',26,null);
 ${insert}select i+30000,3,make_date(2000+i/12,1+i%12,1),case when i=11 then 49.99 else 50 end,true,'verified',null,null from generate_series(0,23)i;
 ${insert}select i+40000,4,make_date(2000+i,1,1),case when i=4 then 499.99 else 500 end,true,'verified',null,null from generate_series(0,9)i;`)
      await migrate('13_uhl_dedication')
      const sync = 'select uhl_awards.backfill_dedication();'
      await sql(
        "update uhl_awards.catalog set published=true where category='dedication';" +
          sync,
      )
      const wins = async (h) =>
        (
          await rows(
            "select right(code,3) k,season from uhl_awards.history where revoked_at is null and code like 'uhl-de-%' and hiker_id=" +
              h +
              ' order by code,season',
          )
        ).map((r) => r.k + '/' + r.season)
      assert.deepEqual(
        await wins(1),
        [
          'a01',
          'a02',
          'a03',
          'a04',
          'a05',
          'a06',
          'b01',
          'b02',
          'b03',
          'b04',
          'b05',
        ].map((k) => k + '/0'),
      )
      assert.deepEqual(await wins(2), [])
      assert.deepEqual(await wins(3), ['c01/2001'])
      assert.deepEqual(await wins(4), ['c02/0'])
      await sql(
        "update records set verified=true,record_status='verified' where id=2701",
      )
      assert.deepEqual(await wins(2), ['a01/0', 'b01/0'])
      await sql('update records set event_master_id=2 where id=2701')
      assert.deepEqual(await wins(2), ['a01/0'])
      await sql(
        'update records set distance_km=50 where id=30011;update records set distance_km=500 where id=40004',
      )
      assert.deepEqual(await wins(3), ['c01/2000', 'c01/2001'])
      assert.deepEqual(await wins(4), ['c02/0', 'c03/0'])
      assert.deepEqual(
        await rows(
          "select value::int n,unit from uhl_awards.dedication(4) where unit='× 500 km' order by value",
        ),
        [
          { n: 5, unit: '× 500 km' },
          { n: 10, unit: '× 500 km' },
        ],
      )
      await sql(
        'delete from records where id=40004;delete from records where id=30002',
      )
      assert.deepEqual(await wins(4), ['c02/0'])
      assert.deepEqual(await wins(3), ['c01/2001'])
      // Aggregate 2656 is required to meet 500 km in 2021 but must not advance count.
      await sql(
        insert +
          "select 50000+i,2,make_date(2017+i,1,1),500,true,'verified',null,null from generate_series(0,3)i",
      )
      await sql(
        'update records set distance_km=10 where id=2701;update records set verified=false where id in (20049,20048,20047,20046,20045)',
      )
      assert.deepEqual(await wins(2), ['c02/0'])
      await sql('update records set verified=false where id=2656')
      assert.deepEqual(await wins(2), [])
      await sql('update records set verified=true where id=2656')
      assert.deepEqual(await wins(2), ['c02/0'])

      await sql('update records set verified=true where id=20045')
      assert.deepEqual(await wins(2), ['a01/0', 'c02/0'])
      const progress = async (h, code, season = 0) =>
        Number(
          (
            await rows(
              'select progress from uhl_awards.dedication(' +
                h +
                ") where code='uhl-de-" +
                code +
                "' and season=" +
                season,
            )
          )[0].progress,
        )
      assert.equal(await progress(2, 'b01'), 24 / 25)
      assert.equal(await progress(3, 'c01', 2000), 11 / 12)
      assert.equal(await progress(4, 'c03'), 0.5)
      assert.equal(
        (
          await rows(
            'select unit from uhl_awards.dedication(3) where season=2001',
          )
        )[0].unit,
        '× 50 km',
      )
      const history = () =>
        rows(
          'select id,evidence,earned_at,revoked_at from uhl_awards.history order by id',
        )
      const before = await history()
      await sql(sync)
      assert.deepEqual(await history(), before)
      const langs = Object.keys(
        JSON.parse(read('app/achievements/yearUnits.json')),
      )
      assert.equal(langs.length, 35)
      for (const l of langs) {
        const catalog = (
          await rows("select public.uhl_achievements('" + l + "',null,false) v")
        )[0].v.filter((x) => x.category === 'dedication')
        assert.equal(catalog.length, 14)
        assert.ok(
          catalog.every(
            (x) =>
              x.text.title &&
              x.text.family &&
              x.text.description &&
              x.text.requirements,
          ),
        )
      }
    } finally {
      await db.close()
    }
  },
)
