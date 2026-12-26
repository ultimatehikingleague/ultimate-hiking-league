import { selectHomeEvents } from '../app/lib/home-events.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { rankDistance } from '../app/lib/rankings.ts'

const source = fs.readFileSync(new URL('../app/home-page.tsx', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: {
  jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
} }).outputText
const hikers = [
  { id: 1, display_name: 'Lifetime', country: 'DE', division: 'gold', total_km: 200 },
  { id: 2, display_name: 'Season', country: 'AT', division: 'gold', total_km: 100 },
]
const season = [{ hiker_id: 1, season_km: 10 }, { hiker_id: 2, season_km: 50 }]
const jsx = (type, props) => ({ type: typeof type === 'function' ? type.name : type, props })

for (const year of [2026, 2027]) test('home rankings and no recent-activity query in ' + year, async () => {
  const tables = []
  const limits = []
  const q = { returns: () => q, select: () => q, eq: () => q, gte: () => q, order: () => q, range: (from,to) => { limits.push(to-from+1); return q },
    single: async () => ({ data: null }), then: resolve => resolve({ data: [] })}
  const clients = {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'next-intl/server': { getTranslations: async () => Object.assign(key => key, { rich: key => key }), getLocale: async () => 'de' },
    '../i18n/client-scope': { clientScope: () => ({ children }) => children },
    './lib/supabase': {supabase: {from: table => { tables.push(table); return q }}},
    './lib/season': { getSeasonYear: () => year, SEASON_RANKINGS_START: 2027 },
    './lib/rankings': {
      fetchActiveHikers: async () => hikers, fetchSeasonRows: async () => season, rankDistance,
      fetchSkyscraperRanking: async () => [{ ...hikers[1], value: 1900 }], rankingResult: (_, value) => value,
    },
    './lib/weekly-ranking': { weeklyMovement: () => undefined },
    './lib/event-card-media': { eventCardMedia: async () => new Map() },
    './lib/event-calendar-date': { calendarToday: () => '2026-12-26' },
    './lib/home-events': { selectHomeEvents },
    './components/HomeRankingPreview': { __esModule: true, default: function HomeRankingPreview() {} },
    './lib/partnerBookings': { getPartnerAds: async () => [] },
    './lib/event-reviews': { latestEventReviews: async () => [] },
  }
  const fallback = new Proxy({__esModule:true,default:'Component'}, {get:(o,k)=>k in o?o[k]:String(k)})
  const exports = {}
  new Function('require', 'exports', compiled)(name => clients[name] ?? fallback, exports)
  const tree = await exports.default()
  const findRanking = node => Array.isArray(node)
    ? node.map(findRanking).find(Boolean)
    : node?.type === 'HomeRankingPreview' ? node.props : node?.props && findRanking(node.props.children)
  const ranking = findRanking(tree)
  assert.equal(ranking.variant, 'championship')
  assert.equal(ranking.compactDivisionLeaders, true)
  assert.equal(ranking.rankings.all[0].display_name, 'Lifetime')
  assert.equal(ranking.rankings.gold[0].display_name, year === 2026 ? 'Lifetime' : 'Season')
  assert.equal(ranking.rankings.skyscraper[0].display_name, 'Season')
  assert.equal(ranking.seasonal?.year, year >= 2027 ? year : undefined)
  assert.deepEqual(limits,[32])
  assert.doesNotMatch(JSON.stringify(tree), /latestActivities|allTimeReserved/)
  assert.deepEqual(tables.sort(), ['challenges', 'events_master', 'site_stats'])
})

test('home picks distinct countries within fourteen calendar days, then fills by date and ID', async () => {
  const pick = async rows => (await selectHomeEvents('2026-12-26', async (from,to) => ({
    data: rows.slice(from,to+1), error: null,
  }))).map(e => e.id)
  const event = (id, country_code = 'DE', event_date = '2026-12-26') => ({ id, country_code, event_date })
  const rows = [event(0,'CH','2026-12-25'),...Array.from({ length: 34 }, (_,i) => event(i+1))]
  assert.deepEqual(await pick([...rows,event(35,'IT','2027-01-08'),event(36,'NL','2027-01-09')]),[1,2,3,4,5,35])
  assert.deepEqual(await pick([...rows,...['IT','NL','FR','PL','ES','AT'].map((c,i)=>event(i+35,c))]),[1,35,36,37,38,39])
  assert.deepEqual(await pick([event(1),event(2),...['DE','DE','DE','DE','IT'].map((c,i)=>event(i+3,c,'2027-01-10'))]),[1,2,3,4,5,6])
  assert.deepEqual(await pick([]),[])
})
