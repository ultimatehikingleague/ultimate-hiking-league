// Isolated preview only. Execute the versioned SQL functions in disposable in-memory Postgres.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import fixture from './release-fixture.cjs'

const { response } = fixture
const loadLocal = createRequire(import.meta.url)

async function preview(port) {
  const { PGlite } = loadLocal(process.env.PGLITE_MODULE || '@electric-sql/pglite')
  const db = new PGlite()
  const sql = readFileSync(resolve(import.meta.dirname,'../../supabase/migrations/20261228_uhl_hoty.sql'),'utf8')
  const end = sql.indexOf('grant execute on function public.uhl_hoty_rules()')
  if (end < 0) throw new Error('Review local HOTY SQL boundary')
  await db.exec('create role anon; create role authenticated; ' + sql.slice(0, end))
  const server = createServer(async (req, res) => {
    const origin = req.headers.origin
    if (origin && !/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) return res.writeHead(403).end()
    res.setHeader('Access-Control-Allow-Origin',origin || 'http://127.0.0.1')
    res.setHeader('Access-Control-Allow-Headers','apikey,authorization,content-type,content-profile,accept-profile,x-client-info,prefer,x-supabase-api-version')
    res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS')
    if (req.method==='OPTIONS') return res.writeHead(204).end()
    res.setHeader('Content-Type','application/json')
    const url = new URL(req.url,'http://127.0.0.1')
    try {
      let body
      if (url.pathname==='/rest/v1/rpc/uhl_hoty_rules') {
        body=(await db.query('select public.uhl_hoty_rules() as value')).rows[0].value
      } else if (url.pathname==='/rest/v1/rpc/uhl_hoty_calculate') {
        let data=''
        for await(const chunk of req) {
          data+=chunk
          if(data.length>4096) return res.writeHead(413).end()
        }
        const {km,gain,pace=null,actual=null,minutes=null}=JSON.parse(data)
        body=(await db.query('select public.uhl_hoty_calculate($1,$2,$3,$4,$5) as value',[km,gain,pace,actual,minutes])).rows[0].value
      } else {
        body=response(url,new Headers(req.headers)).body
      }
      res.end(JSON.stringify(body))
    } catch {
      res.writeHead(400).end(JSON.stringify({message:'Invalid fixture request'}))
    }
  })
  server.listen(port,'127.0.0.1',()=>console.log('Local HOTY ready',port))
}
preview(Number(process.argv[2] || 3611)).catch(error=>{console.error(error.message);process.exitCode=1})
