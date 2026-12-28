import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test(
  'Geografische UHL-Aufnahmen, Rechte und manuelle Bildwahl',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    try {
      const lib = readFileSync(
        'supabase/migrations/20261218_calendar_image_library.sql',
        'utf8',
      )
      const season = readFileSync(
        'supabase/migrations/20261219_calendar_seasonal_fallback.sql',
        'utf8',
      )
      await db.exec(
        `create role anon; create role authenticated; create schema auth;create schema storage;
 create table events_master(id bigint primary key);
 create table storage.objects(bucket_id text,name text);
 create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
 create table admin_users(user_id uuid);insert into admin_users values(auth.uid());` +
          lib.slice(
            lib.indexOf('create function public.calendar_image_key'),
            lib.indexOf('alter table public.calendar_images'),
          ) +
          season.slice(
            season.indexOf('create function public.calendar_image_category'),
            season.indexOf(
              'create or replace function public.calendar_image_pick',
            ),
          ),
      )
      await db.exec(
        readFileSync('supabase/migrations/20270101_uhl_library.sql', 'utf8'),
      )
      const pick = async (override = null, country = 'DE', seed = 'x') =>
        (
          await db.query(
            "select image_id from calendar_image_pick('Berlin',$1,'','','2027-01-01',$2,$3)",
            [country, seed, override],
          )
        ).rows[0]?.image_id
      const save = (id, license, prefer_local, rights_confirmed = true) =>
        db.query('select calendar_image_save($1,$2,$3)', [
          id,
          JSON.stringify({
            title: 'Test',
            author: 'UHL',
            license,
            status: 'approved',
            rights_confirmed,
            rights_evidence: 'Test',
            source_url: 'https://example.org/',
            prefer_local,
          }),
          JSON.stringify([
            {
              kind: 'place',
              country: 'DE',
              city: 'Berlin',
              season: license === 'CC0 1.0' ? 'winter' : '',
            },
          ]),
        ])
      const [ext, a, b] = [
        crypto.randomUUID(),
        crypto.randomUUID(),
        crypto.randomUUID(),
      ]
      for (const id of [ext, a, b]) {
        await db.query(
          "insert into storage.objects values ('calendar-images',$1),('calendar-images-public',$1)",
          [id + '.webp'],
        )
        await save(id, id === ext ? 'CC0 1.0' : 'UHL')
      }
      assert.equal(await pick(ext), ext)
      assert.equal(await pick(null, 'AT'), undefined)
      const seen = new Set()
      for (let i = 0; i < 30; i++) seen.add(await pick(null, 'DE', String(i)))
      assert.deepEqual(seen, new Set([a, b]))
      await save(a, 'UHL', false)
      await save(b, 'UHL Rights', false)
      assert.equal(await pick(), ext)
      await assert.rejects(save(a, 'UHL', true, false), /Commercial use/)
      await db.exec('delete from admin_users')
      await assert.rejects(save(b, 'UHL', true), /Administrator required/)
    } finally {
      await db.close()
    }
  },
)
