import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { installSeasonArchive } from './fixtures/season-archive.mjs'
test(
  'Personal Bests – weighted speed, ties, thresholds, missing values and edition identity',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    try {
      await installSeasonArchive(db)
      await db.exec(`alter table hikers add column if not exists hide_private_records boolean;
alter table record_submissions add column if not exists garmin_source_key text, add column if not exists proof_image_url text;
alter table records add column if not exists time_hours numeric;
insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,time_text,verified,record_status,event_master_id,created_at)
values (601,1,'2026-03-01',25,500,'05:00',true,'verified',1,'2026-04-01'),
(602,1,'2026-03-02',10,600,'01:00',true,'verified',1,'2026-04-01'),
(603,1,'2026-03-03',9,1200,null,true,'verified',null,'2026-04-01'),
(604,2,'2026-03-04',50,null,'10:00',true,'verified',null,'2026-04-01'),
(605,2,'2026-03-05',120,null,'02:00',false,'pending',null,'2026-04-01');`)
      await db.exec(
        readFileSync('supabase/migrations/20270110_uhl_personal_bests.sql', 'utf8').replaceAll(
          'statement_timestamp()',
          "'2026-12-29'::timestamptz",
        ),
      )
      const read = async (n) => (await db.query('select public.uhl_personal_bests(1,$1) x', [n])).rows[0].x
      const profile = await read(null)
      assert.equal(profile.stats[0].partial_time, true)
      assert.equal(profile.stats[0].duration, 21600)
      assert.equal(profile.stats[0].km, 44)
      assert.equal(await read(6), null)
      assert.equal(
        (await read(2)).some((row) => row.h === 2),
        false,
      )
      assert.equal(profile.stats[0].editions, 1)
      assert.equal(profile.stats[0].speed, 5.83)
      assert.equal((await read(4))[0].v, 60)
      assert.deepEqual(
        (await read(3)).map((x) => x.pos),
        [1, 1],
      )
      for (const n of [5, 9, 10]) assert.equal(await read(n), null)
      assert.equal(
        profile.best.some((r) => r.k === 5 || r.k === 6),
        false,
      )
      assert.deepEqual(
        profile.best.filter((r) => r.k >= 9).map((r) => r.pos),
        [null, null],
      )
      for (const n of [1, 2, 3, 4, 7, 8]) {
        let rows = await read(n)
        assert.equal(new Set(rows.map((r) => r.h)).size, rows.length)
      }
      assert.equal(profile.archive, null)
      await db.exec(`
      insert into uhl_hoty.closed select y,now(),now(),jsonb_build_array(jsonb_build_object('id',1,'rank',case y when 2026 then 1 when 2027 then 8 else 4 end,'events','[]'::jsonb)) from generate_series(2026,2029)y;
      insert into uhl_hoty.annual select y,1,100,2000,1 from generate_series(2026,2029)y;
      insert into uhl_hoty.annual_positions values
      (2026,1,1,'silver',7,9,100),(2027,1,1,'gold',5,4,null),
      (2028,1,1,'platinum',3,6,null),(2029,1,1,'gold',2,5,null);
      insert into uhl_awards.catalog(code,category,difficulty,scope,thresholds) values('uhl-aa-e01','annual',4,'annual','{"km":100}');
      insert into uhl_awards.history(code,hiker_id,season,evidence) values('uhl-aa-e01',1,2027,'{"country":"AT"}');
      `)
      assert.equal((await read(null)).archive, null)
      await db.exec(
        readFileSync('supabase/migrations/20270110_uhl_personal_bests.sql', 'utf8')
          .replace('create function', 'create or replace function')
          .replaceAll('statement_timestamp()', "'2030-01-03'::timestamptz"),
      )
      assert.equal(await read(6), null)
      const final = (await read(null)).archive
      assert.deepEqual(
        final.map((r) => [r.k, r.v, r.yr]),
        [
          [11, 7, 2026],
          [12, 2, 2029],
          [13, 3, 2028],
          [14, 4, 2027],
          [15, 1, 2027],
          [16, 4, 2028],
        ],
      )
      assert.equal(final.find((r) => r.k === 15).country, 'AT')
      await db.exec(
        "update uhl_awards.history set revoked_at=now(),reason='fixture' where code='uhl-aa-e01'",
      )
      assert.equal(
        (await read(null)).archive.some((r) => r.k === 15),
        false,
      )
    } finally {
      await db.close()
    }
  },
)
