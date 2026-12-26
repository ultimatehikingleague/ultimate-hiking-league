import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const schema = readFileSync('tests/fixtures/hoty.sql','utf8')

test(
  'HOTY · eligibility, edition, ties, capped top twelve, history and corrections',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    try {
      await db.exec(schema + `
   insert into records select i,1,i,i,'2027-01-01',true,'verified_admin_submission',null,'club',true,150,'20:00',3000 from generate_series(1,12)i;
  `)
      const sql = readFileSync('supabase/migrations/20261228_uhl_hoty.sql', 'utf8')
      await db.exec(sql.replaceAll('now()', "timestamptz '2028-02-01 10:00Z'"))
      const read = async (id = 'null', year = 2027) =>
        (await db.query('select public.uhl_hoty(' + year + ',' + id + ') data')).rows[0].data
      assert.deepEqual(await read(1, 2026), [])
      assert.deepEqual(await read(1, 2029), [])
      assert.equal((await read(1))[0].points, 1200)
      await db.exec(`
   update records set elevation_gain=0 where id=12;
   insert into records select 13,1,13,13,'2027-12-31',true,'verified_elapsed','official_event',null,true,175,'25:00:00',3500;
   insert into records select 14,1,13,13,'2027-12-31',true,'verified_elapsed','official_event',null,true,1,'25:00',5;
   insert into records select 20+i,i,1,1,'2027-03-01',true,'verified_admin_submission',null,'club',true,52.5,'10:00',case when i=4 then 0 else 375 end from generate_series(2,5)i;
   set role anon;
  `)
      assert.deepEqual(
        (await read()).map((a) => [a.id, a.rank, a.points]),
        [
          [1, 1, 1200],
          [3, 2, 75.5],
          [2, 2, 75.5],
          [4, 4, 68.5],
        ],
      )
      assert.equal((await read(2))[0].rank, 2)
      assert.equal((await read(1))[0].events.length, 12)
      await assert.rejects(db.query('select * from uhl_hoty.results_v1(2027)'))
      await db.exec('reset role; delete from records where id=13')
      assert.equal((await read(1))[0].points, 1175)
      await db.exec(
        "update records set verified=false where id=12; update records set time_text='00:00' where id=14",
      )
      assert.equal((await read(1))[0].count, 11)
      await db.exec(`
    update records set activity_date='2028-01-01' where id=1;
    update records set record_status='verified' where id=2;
    update records set record_source='private' where id=3;
    update records set event_distance_id=2 where id=4;
    update records set is_public=false where id=5;
    update records set elevation_gain=null where id=6;
    update records set record_type='private' where id=7;
    update records set distance_km=0 where id=8;
    update records set time_text='02:67' where id=9;
    update records set elevation_gain=-1 where id=10;
    update records set distance_km=50.01,time_text='10:00',elevation_gain=125 where id=11;
    update hikers set profile_status='paused' where id=2;
    update auth.users set banned_until='2030-01-01' where id=3;
    insert into user_bans values(encode(sha256(convert_to('4@test.invalid','UTF8')),'hex'));
  `)
      assert.equal((await read(1, 2028))[0].points, 100)
      assert.deepEqual(
        (await read()).map((a) => a.points),
        [69.51],
      )
      await db.exec('update auth.users set deleted_at=now() where id=1')
      assert.deepEqual(await read(), [])
    } finally {
      await db.close()
    }
  },
)

test(
  'HOTY · Berlin receipt, cutoff, calculator, immutable seasonal results and late personal records',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    try {
      await db.exec(
        schema +
          `
   alter table hikers add column division text default 'gold';
   alter table records add primary key(id),add column created_at timestamptz default now();
   create schema uhl_reviews_private;
   create table uhl_reviews_private.self_submitted_records(record_id int, submission_id int);
   create table record_submissions(id bigint,hiker_id bigint,created_at timestamptz,status text,distance_km numeric default 50);
   create table admin_users(user_id int);
   insert into admin_users values (1);
   create function auth.uid() returns integer language sql as 'select 1';
   create function approve_garmin_event_submission(p_id bigint,p_event_master_id bigint,p_event_distance_id bigint,numeric,text)
   returns void language plpgsql as $$
   declare submission record_submissions%rowtype;
   begin
    select * into strict submission from record_submissions where id=p_id;
    insert into public.records (hiker_id,event_master_id,event_distance_id,is_public,distance_km,
      id,activity_date,verified,record_status,time_text,elevation_gain)
    values(submission.hiker_id, p_event_master_id, p_event_distance_id, true, submission.distance_km,
      9,'2027-11-01',true,'verified_admin_submission','10:00',125);
   end $$;
   create view hiker_season_stats as select hiker_id::bigint hiker_id,2027 season_year,0::numeric season_km,
      0::numeric season_elevation_gain,0::bigint season_records from records;
   grant select on hiker_season_stats to anon;
  `,
      )
      const clock = "current_setting('test.clock')::timestamptz"
      for (const file of ['20261228_uhl_hoty', '20261229_uhl_season_close']) {
        await db.exec(
          readFileSync('supabase/migrations/' + file + '.sql', 'utf8')
            .replaceAll('now()', clock)
            .replaceAll('statement_timestamp()', clock),
        )
      }
      const get = async (sql) => (await db.query('select ' + sql + ' as x')).rows[0].x
      const read = () => get('uhl_hoty(2027,1)')
      const at = (t) => db.exec("set test.clock='2027-12-31 " + t + "Z'")
      const insert = (id, h, ref = 'null') =>
        db.exec(`insert into records(id,hiker_id,event_master_id,event_distance_id,activity_date,
   verified,record_status,is_public,distance_km,time_text,elevation_gain,created_at,season_submission_id)
   values(${id},${h},${id},${id},'2027-11-01',true,'verified_admin_submission',true,50.01,'10:00',125,'2027-01-01',${ref})`)
      await at('21:59:59')
      await insert(1, 1)
      await insert(2, 2)
      await db.exec("insert into record_submissions values (9,3,'2020-01-01','pending'); select approve_garmin_event_submission(9,9,9,150,null)")
      assert.equal((await get('uhl_hoty(2027,3)'))[0].count,1)
      await db.exec("insert into record_submissions values (7,1,'2020-01-01','pending')")
      assert.equal((await read())[0].points, 69.51)
      assert.deepEqual(
        await get('uhl_hoty_calculate(150,125,null,50.01,600)'),
        await get('uhl_hoty_calculate(150,125,5.001)'),
      )
      assert.equal((await get('uhl_hoty_calculate(150,125,5.001)')).points, (await read())[0].points)
      assert.equal((await get('uhl_hoty_calculate(500,5000,10)')).annual, 1200)
      assert.equal((await get('uhl_hoty_calculate(0,0,0)')).points, 0)
      assert.equal(await get('uhl_hoty_calculate(100,300,null,10,0)'), null)
      await at('22:00:00')
      await insert(3, 1)
      await db.exec(
        "insert into record_submissions values (8,1,'2020-01-01','pending');update record_submissions set created_at='2021-01-01' where id=8",
      )
      await insert(4, 1, 8)
      assert.equal((await read())[0].count, 1)
      assert.equal(await get('(select season_records::int from hiker_season_stats where hiker_id=1)'), 1)
      await at('22:59:59')
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'), 0)
      await at('23:00:00')
      await insert(5, 1, 7)
      assert.equal((await read())[0].count,2)
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'),0)
      await db.exec("set test.clock='2028-01-07 22:59:59Z';select uhl_hoty.close_due()")
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'),0)
      await db.exec("set test.clock='2028-01-07 23:00:00Z'; select uhl_hoty.close_due(); select uhl_hoty.close_due()")
      const frozen = await read()
      assert.equal(frozen[0].count, 2)
      // Accept historical evidence without changing its activity year or moving it to this season.
      await db.exec(`
        insert into records(id,hiker_id,event_master_id,event_distance_id,activity_date,
          verified,record_status,is_public,distance_km,time_text,elevation_gain)
        values (10,4,10,10,'2025-03-01',true,'verified_admin_submission',true,40,'08:00',200),
               (11,4,11,11,'2026-03-01',true,'verified_admin_submission',true,50,'10:00',400)
      `)
      assert.equal(await get('(select sum(distance_km)::int from records where verified and hiker_id=4)'),90)
      assert.equal(await get('(select count(*)::int from hiker_season_stats where hiker_id=4)'),0)
      assert.deepEqual(await get('uhl_hoty(2028,4)'),[])
      assert.deepEqual(await get('uhl_hoty(2026,4)'),[])
      await db.exec(
        "delete from records where id=1;update records set elevation_gain=3000;update events_master set title='Changed';select uhl_hoty.close_due()",
      )
      assert.deepEqual(await read(), frozen)
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'), 1)
      assert.equal(
        await get(
          '(select distance_rank::int from uhl_hoty.annual_positions where season=2027 and hiker_id=1)',
        ),
        1,
      )
      await db.exec(`
        insert into uhl_hoty.authorizations(season,hiker,record_id,administrator,category,evidence,reason,expected,replacement)
        select 2027,1,1,'1','technical','ticket','correct gain',s,jsonb_set(s,'{annual,0,gain}','251')
        from uhl_hoty.snapshot(2027) s;
        set role anon`)
      await assert.rejects(db.query('select public.uhl_apply_season_correction(1)'))
      await db.exec('reset role;delete from admin_users;set role authenticated')
      await assert.rejects(db.query('select public.uhl_apply_season_correction(1)'))
      await db.exec('reset role;insert into admin_users values(1);set role authenticated;select public.uhl_apply_season_correction(1)')
      await assert.rejects(db.query('select public.uhl_apply_season_correction(1)'))
      await db.exec('reset role')
      assert.equal(await get('(select count(*)::int from uhl_hoty.corrections where previous<>corrected)'),1)
      await db.exec('set role anon')
      assert.equal(await get('(select season_records::int from hiker_season_stats where hiker_id=1)'), 2)
      assert.equal((await get('uhl_hoty(2027)')).length, 3)
      await assert.rejects(db.query('select * from uhl_hoty.closed'))
    } finally {
      await db.close()
    }
  },
)
