import { requestLanguage, communication } from '@/i18n/communication'
import { NextResponse } from 'next/server'
import { Resend } from 'resend'

export async function POST(req: Request) {
  const { locale, tag, messages: { ui, login, mail } } = await communication(requestLanguage(req))
  const apiKey = process.env.RESEND_API_KEY

  if (!apiKey) {
    return NextResponse.json(
      { success: false, error: ui.authProviderIssue },
      { status: 500 }
    )
  }

  const resend = new Resend(apiKey)
  try {
    const body = await req.json()
    const { email, type } = body

    if (!email) {
      return NextResponse.json(
        { success: false, error: ui.authProviderIssue },
        { status: 400 }
      )
    }

    if (type !== 'welcome') {
      return NextResponse.json(
        { success: false, error: ui.authProviderIssue },
        { status: 400 }
      )
    }

    const base = 'https://www.ultimatehikingleague.com'
    const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    const { error } = await resend.emails.send({
      from: 'Ultimate Hiking League <welcome@mail.ultimatehikingleague.com>',
      to: email,
      subject: mail.welcome + ' · Ultimate European Hiking League',
      html: `<div lang="${tag}" style="background:#141312;padding:32px 16px;font:16px Arial,sans-serif;color:#fff">
        <div style="max-width:520px;margin:auto;background:#1c1b1a;border-radius:16px;padding:28px">
          <h1>${escape(mail.welcome)} · Ultimate Hiking League</h1>
          <p>${escape(login.registered)}</p>
          <p><a style="color:#eac67e" href="${base}/${locale}/events">${escape(ui.upcomingEvents)}</a>
          · <a style="color:#eac67e" href="${base}/${locale}/leaderboard/overall">${escape(ui.rankings)}</a></p>
          <a style="display:inline-block;background:#fff;color:#000;padding:12px 20px;border-radius:12px" href="${base}/account">${escape(ui.myAccount)}</a>
          <p>Show us who you are.</p>
        </div></div>`,
      text: [
        mail.welcome + ' · Ultimate Hiking League', login.registered,
        ui.myAccount + ' · https://www.ultimatehikingleague.com/account',
        ui.upcomingEvents + ` · ${base}/${locale}/events`,
        ui.rankings + ` · ${base}/${locale}/leaderboard/overall`,
        'Show us who you are.',
      ].join('\n\n'),
    })

    if (error) {
      console.error('Resend error:', error)
      return NextResponse.json(
        { success: false, error: ui.authProviderIssue },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('send-submission-email error:', error)
    return NextResponse.json(
      { success: false, error: ui.authProviderIssue },
      { status: 500 }
    )
  }
}