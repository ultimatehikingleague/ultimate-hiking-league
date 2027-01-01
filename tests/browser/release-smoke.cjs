'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {chromium}=require(process.env.UHL_PLAYWRIGHT || 'playwright')
const {response,user}=require('./release-fixture.cjs')
const languages=['de','en','fr','nl','pl','it','es','cs']
;(async()=>{
  const browser=await chromium.launch(process.env.UHL_CHROME ? {executablePath:process.env.UHL_CHROME} : {})
  try{
    for(const [port,year] of [[55826,2026],[55827,2027]]){
      const base='http://127.0.0.1:'+port
      const context=await browser.newContext({timezoneId:'America/Los_Angeles',viewport:{width:390,height:950}})
      await context.addInitScript(user=>{
        localStorage.setItem('uhl_cookie_consent','necessary_only')
        const session=JSON.stringify({access_token:'fixture-token',refresh_token:'fixture-token',expires_at:1890000000,user})
        for(const k of ['sb-astdepkrdkmufsydxviz-auth-token','sb-build-fixture-auth-token'])localStorage.setItem(k,session)
      },user)
      let adminVerified = false
      await context.route('**/*',route=>{
        const request=route.request(),url=new URL(request.url())
        if(url.hostname==='127.0.0.1')return route.continue()
        if(!url.hostname.endsWith('.supabase.co')&&url.hostname!=='build-fixture.invalid')return route.abort()
        const cors={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,HEAD,OPTIONS','access-control-allow-headers':'*'}
        if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:cors})
        if(url.pathname==='/rest/v1/rpc/uhl_admin_access'){
          assert.equal(request.method(),'POST')
          assert.equal(request.headers().authorization,'Bearer fixture-token')
          return route.fulfill({json:adminVerified ? {state:'ready',seconds:3600} : {state:'pending'},headers:cors})
        }
        if(url.pathname==='/rest/v1/rpc/uhl_personal_bests'){
          const {person,metric}=request.postDataJSON()
          assert.equal(Number(person),1)
          assert.equal(metric,null)
          const stats=[{season:0,km:14000},{season:2026,km:33}]
          if(year===2027)stats.push({season:2027,km:10})
          return route.fulfill({json:{stats},headers:cors})
        }
        return route.fulfill({json:response(url,new Headers(request.headers())).body,headers:cors})
      })
      const page=await context.newPage()
      await page.clock.setFixedTime(new Date(year===2026?'2026-12-31T22:59:59Z':'2026-12-31T23:00:00Z'))
      const heading=name=>page.getByRole('heading',{name,exact:true})
      const narrow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
      for(const lang of languages){
        const {ui}=JSON.parse(fs.readFileSync('messages/'+(['fr','nl'].includes(lang)?'wave1/':'')+lang+'.json'))
        const entry=base+'/'+lang
        assert.equal((await page.goto(entry)).status(),200)
        await page.locator('[data-home-ranking="all"] [data-rank-row="1"]').getByText('Alma Lifetime').waitFor()
        const sky=page.locator('[data-home-ranking="skyscraper"]')
        await sky.locator('[data-rank-row="1"]').getByText('Zora Season').waitFor()
        assert.equal(await page.locator('html').getAttribute('lang'),lang)
        assert.equal(await heading(ui.latestActivities).count(),0)
        assert.equal(await heading(ui.topSeason.replace('{year}','2027')).count(),Number(year===2027))
        assert.equal(await sky.locator('header a').getAttribute('href'),'/'+lang+'/skyscraper')
        await narrow()
        await page.setViewportSize({width:1440,height:950})
        assert.equal(await page.locator('[data-home-preview="championship"]').count(),1)
        assert.equal(await page.locator('[data-home-ranking]').count(),6)
        assert.deepEqual(await page.locator('[data-top-pair] > section').evaluateAll(nodes=>nodes.map(n=>n.dataset.homeRanking)),['hoty','all'])
        await page.setViewportSize({width:390,height:950})
        assert.equal((await page.goto(entry+'/1')).status(),200)
        const stats=page.locator('#profile-season > section')
        const season=await stats.first().innerText()
        assert.ok(season.includes(String(year)))
        assert.match(season,year===2026?/33 km/i:/10 km/i)
        assert.match(await stats.nth(1).innerText(),/14[\s.,]?000 km/i)
        await narrow()
      }
      if(year===2027){
        await context.addCookies([{name:'uhl_language',value:'en',url:base}])
        await page.goto(base+'/account')
        const life=page.locator('#profile-season > section').nth(1)
        await life.waitFor()
        const current=page.locator('#profile-season > section').first()
        assert.match(await current.innerText(),/2027[\s\S]*10 km/i)
        const before=await life.innerText()
        await page.locator('#profile-history summary').click()
        assert.equal(await page.locator('#profile-history select').inputValue(),'2026')
        assert.match(await page.locator('#profile-history').innerText(),/33 km/i)
        assert.match(await current.innerText(),/2027[\s\S]*10 km/i)
        assert.equal(await life.innerText(),before)
        await page.goto(base+'/de/leaderboard/overall?season=current')
        await page.locator('[data-full-sport-ranking] [data-rank-row="1"]').getByText('Zora Season').waitFor()
        await page.goto(base+'/de/skyscraper')
        await page.locator('[data-full-sport-ranking] [data-rank-row="1"]').getByText('Zora Season').waitFor()
        await page.goto(base+'/admin')
        const retry=page.getByRole('button',{name:'Zugang erneut prüfen',exact:true})
        await retry.waitFor()
        assert.equal(await heading('Garmin-Monitoring').count(),0)
        adminVerified=true
        await retry.click()
        await heading('Garmin-Monitoring').waitFor()
        const monitor=page.locator('section[aria-labelledby="garmin-monitoring-title"]')
        await monitor.getByText('9 / 1.000 · 0,9 %',{exact:true}).waitFor()
        await monitor.getByRole('columnheader',{name:'Veröffentlicht'}).waitFor()
        await monitor.getByRole('button',{name:'Gesamt',exact:true}).click()
        await monitor.getByText('Alma Lifetime',{exact:true}).waitFor()
        await page.goto(base+'/admin/partners')
        await heading('Buchung anlegen').waitFor()
        await page.locator('select option[value="test-partner"]').first().waitFor({state:'attached'})
        assert.equal((await page.request.get(base+'/api/admin/partners/documents?id=00000000-0000-4000-8000-000000000001')).status(),403)
        assert.equal((await page.request.get(base+'/shop')).status(),200)
        assert.equal((await page.request.get(base+'/milestone-shop')).status(),404)
        assert.equal((await page.request.get(base+'/account/rewards')).status(),404)
        assert.equal((await page.goto(base+'/milestone-shop/regeln')).status(),200)
        const { milestoneRules } = JSON.parse(fs.readFileSync('messages/en.json'))
        await heading(milestoneRules.title).waitFor()
        const openingNotice = milestoneRules.opensOn.replace('{date}', 'December 1, 2026')
        await page.getByText(openingNotice, {exact:true}).waitFor()
        assert.equal(await page.locator('header a[href="/milestone-shop"]').count(),0)

        await page.goto(base+'/milestone-shop/regeln?from=preview')
        const previewBack = page.getByRole('link', {name:milestoneRules.backToPreview,exact:true}).last()
        await previewBack.waitFor()
        assert.equal(await previewBack.getAttribute('href'),'/admin/milestone-shop/vorschau')
      }
      await context.close()
      console.log('Browser: '+year+', eight languages, home and public profiles')
    }
    const {default:checkAccountLayout} = await import('./account-layout.mjs')
    await checkAccountLayout(browser,'http://127.0.0.1:55826')
    console.log('Browser: private season switch, rankings, Garmin monitor, partner admin and store passed')
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
