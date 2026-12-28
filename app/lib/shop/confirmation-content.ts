import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { Invoice } from './invoices'
import { PURCHASE_TEXT, WITHDRAWAL_TEXT } from './legal'

import { communication } from '../../../i18n/communication'

export async function orderMail(invoice: Invoice, language: unknown) {
  const { tag, messages: { orderStatus: status, checkoutForm: form, mail } } = await communication(language)
  const currency = new Intl.NumberFormat(tag, { style: 'currency', currency: 'EUR' })
  const money = (cents: number) => currency.format(cents / 100)
  const countries: Record<string, string> = { DE: form.germany, AT: form.austria, CH: form.switzerland }
  const { buyer, lines, shippingCents, discountCents, totalCents } = invoice.snapshot
  const address = [
    buyer.firstName + ' ' + buyer.lastName, buyer.addressLine1, buyer.addressLine2,
    buyer.postCode + ' ' + buyer.city, countries[buyer.country] ?? buyer.country,
  ].filter(Boolean).join('\n')
  const items = lines.map(line => `${line.quantity} × ${line.name} · ${money(line.total_cents)}`).join('\n')

  return {
    subject: mail.order + ' · ULTIMATE Outdoor Store',
    text: [
      ...(tag === 'de' ? [`Hallo ${buyer.firstName},`] : []), totalCents === 0 ? status.freeConfirmedMessage : status.confirmedMessage,
      status.number + ': ' + invoice.order_id, '', items,
      ...(discountCents ? [form.voucherDiscount + ': ' + money(-discountCents)] : []),
      form.shipping + ': ' + money(shippingCents), form.total + ': ' + money(totalCents),
      '', form.address.replace(/^1[.)]\s*/, ''), address, '', mail.attachments, status.contactSupport, 'ULTIMATE Outdoor Store',
    ].join('\n'),
  }
}

export async function renderConsumerInformation(invoice: Invoice): Promise<Buffer> {
  const { terms } = invoice.snapshot
  const doc = await PDFDocument.create()
  doc.setTitle('Verbraucherinformationen – ULTIMATE Outdoor Store')
  doc.setAuthor(invoice.snapshot.seller.name)
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.12, 0.16, 0.13)
  const size = 11
  const margin = 48
  const width = 595.28 - margin * 2
  const headingLines = new Set(['Widerrufsbelehrung für Waren', 'Folgen des Widerrufs', 'Muster-Widerrufsformular'])

  function newPage() {
    const page = doc.addPage([595.28, 841.89])
    page.drawText('ULTIMATE OUTDOOR STORE', { x: margin, y: 792, size: 12, font: bold, color: ink })
    page.drawText(`Seite ${doc.getPageCount()}`, { x: margin, y: 34, size: 9, font: regular, color: ink })
    return page
  }

  let page = newPage()
  page.drawText('Verbraucherinformationen', { x: margin, y: 760, size: 19, font: bold, color: ink })
  let y = 727
  function draw(line: string, heading: boolean) {
    const font = heading ? bold : regular
    let wrapped = ''
    for (const word of line.split(/\s+/)) {
      const next = wrapped ? wrapped + ' ' + word : word
      if (wrapped && font.widthOfTextAtSize(next, size) > width) {
        drawLine(wrapped)
        wrapped = word
      } else {
        wrapped = next
      }
    }
    drawLine(wrapped)

    function drawLine(text: string) {
      if (y < 66 || (heading && y < 90)) { page = newPage(); y = 752 }
      page.drawText(text, { x: margin, y, size, font, color: ink })
      y -= 15
    }
  }

  const content = (terms?.purchase || PURCHASE_TEXT) + '\n\n' + (terms?.withdrawal || WITHDRAWAL_TEXT)
  for (const line of content.split(/\r?\n/)) {
    if (line.trim()) draw(line, headingLines.has(line))
    else y -= 9
  }
  return Buffer.from(await doc.save())
}
