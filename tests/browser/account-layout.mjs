import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import fixture from './release-fixture.cjs'
const {response, user} = fixture

export default async function checkAccountLayout(browser, base) {
  const {account} = JSON.parse(fs.readFileSync('messages/de.json'))
  const context = await browser.newContext({viewport:{width:390,height:844}, timezoneId:'Europe/Berlin'})
  const scenario = {live:true, long:false, photo:true, balance:1260}
  await context.addCookies([{name:'uhl_language',value:'de',url:base}])
  await context.addInitScript(user => {
    localStorage.setItem('uhl_cookie_consent','necessary_only')
    const session = JSON.stringify({access_token:'fixture-token',refresh_token:'fixture-token',expires_at:1890000000,user})
    for (const key of ['sb-astdepkrdkmufsydxviz-auth-token','sb-build-fixture-auth-token']) localStorage.setItem(key,session)
  }, user)
  await context.route('**/*', route => {
    const req = route.request(), url = new URL(req.url())
    if (url.hostname === '127.0.0.1') return route.continue()
    if (!url.hostname.endsWith('.supabase.co') && url.hostname !== 'build-fixture.invalid') return route.abort()
    const headers = {'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,HEAD,OPTIONS','access-control-allow-headers':'*'}
    if (req.method() === 'OPTIONS') return route.fulfill({status:204,headers})
    const name = url.pathname.split('/').at(-1)
    let body = response(url,new Headers(req.headers())).body
    if (name === 'uhl_personal_bests') body = { stats: [
      {season:2026,km:33,gain:1600}, {season:0,km:scenario.long ? 9876543.21 : 14000,gain:4000},
    ]}
    if (name === 'milestone_shop_is_live') body = scenario.live
    if (name === 'get_my_milestone_balance') body = scenario.balance
    if (name === 'hikers' && Array.isArray(body)) body = body.map(row => row.id !== 1 ? row : {
      ...row, display_name:scenario.long ? 'Alexandra Maximiliane Wanderfreundin-Langstrecke' : 'Alex Wanderfreund',
      country:'DE', gender:'W', claimed_profile:true,
      total_km:scenario.long ? 9876543.21 : 14000, avg_speed:3.6,
      profile_image:scenario.photo ? '/ultimate-logo-transparent-weiss.png' : null,
    })
    return route.fulfill({json:body,headers})
  })
  const page = await context.newPage()
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'))
  const overview = page.locator('[data-account-overview]')
  const wallet = page.locator('[data-account-wallet]')
  const load = async () => {
    await page.goto(base+'/account')
    await overview.getByRole('heading',{level:1}).waitFor()
    await overview.locator('#profile-season').waitFor()
    if (scenario.live) await wallet.getByText(scenario.balance.toLocaleString('de-DE'),{exact:true}).waitFor()
  }
  const fits = async () => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1),'Page must not scroll horizontally')
    assert.deepEqual(await overview.locator('a,button,[data-account-stat]').evaluateAll(nodes => nodes.filter(node => {
      const b = node.getBoundingClientRect()
      return b.left < -1 || b.right > innerWidth+1 || node.scrollWidth > node.clientWidth+1
    }).map(n=>n.textContent)),[],'Profile controls and values must fit without clipping')
  }
  try {
    for (const width of [320,360,390,412,768,1440]) {
      await page.setViewportSize({width,height:900})
      await load()
      await fits()
      const cards = overview.locator('[data-account-stat]')
      assert.equal(await cards.count(),24,'Six standings and two sets of nine statistics')
      const columns = overview.locator('#profile-season > section')
      const distances = columns.locator('[data-account-stat]')
      assert.equal(await columns.count(),2)
      for (const column of await columns.all()) assert.equal(await column.locator('[data-account-stat]').count(),9)
      assert.match(await distances.first().innerText(),/33 km/i)
      assert.match(await distances.nth(9).innerText(),/14\.000 km/i)
      const first = await distances.first().boundingBox(), second = await distances.nth(9).boundingBox()
      assert.ok(Math.abs(first.y-second.y)<1 && second.x>first.x,'Distance metrics share one row on mobile')
      assert.ok(first.height<=120,'Metric cards should remain compact')
      for (const name of [account.goToTheShop.replace(/\s*→$/, ''),account.myRewards.replace(/\s*→$/, '')]) {
        const link = wallet.getByRole('link',{name,exact:true})
        assert.ok((await link.boundingBox()).height>=44,'Wallet controls retain a touch-friendly height')
      }
      assert.equal(await wallet.getByRole('link',{name:account.goToTheShop.replace(/\s*→$/, ''),exact:true}).getAttribute('href'),'/milestone-shop')
      assert.equal(await wallet.getByRole('link',{name:account.myRewards.replace(/\s*→$/, ''),exact:true}).getAttribute('href'),'/account/rewards')
      assert.equal(await overview.getByRole('link',{name:account.myCalendar,exact:true}).getAttribute('href'),'/account/calendar')
      if (process.env.UHL_ACCOUNT_SCREENSHOTS && [390,1440].includes(width)) {
        fs.mkdirSync(process.env.UHL_ACCOUNT_SCREENSHOTS,{recursive:true})
        await overview.screenshot({path:path.join(process.env.UHL_ACCOUNT_SCREENSHOTS,'account-'+width+'.png')})
      }
    }
    scenario.long = true
    scenario.photo = false
    scenario.balance = 9876543
    await page.setViewportSize({width:360,height:900})
    await load()
    await page.addStyleTag({content:'html {font-size:125% !important} body { -webkit-text-size-adjust:125%; text-size-adjust:125% }'})
    await fits()
    await overview.getByRole('button',{name:account.editProfile,exact:true}).click()
    await overview.getByRole('button',{name:account.save,exact:true}).waitFor()
    await overview.getByRole('button',{name:account.cancel,exact:true}).last().click()
    await overview.getByRole('button',{name:account.editProfile,exact:true}).waitFor()
    scenario.live = false
    await load()
    assert.equal(await wallet.count(),0,'The existing launch gate remains intact')
    await fits()
    console.log('Browser: account layout at 320–1440px, live wallet, long names, large values, enlarged text and edit controls passed')
  } finally {await context.close()}
}
