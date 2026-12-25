import PDFDocument from 'pdfkit'
import { check, get, dt, requireRole } from './util.js'
import { canRead } from './hire.js'
import { unitIds } from './availability.js'
import type { Response } from 'express'
import fs from 'node:fs'
const money = (v: number) => '$' + (v / 100).toFixed(2)
const format = (t: string) => dt(t).toFormat('MMM d, yyyy h:mm a ZZZZ')
export function pdf(s: any, u: any, id: string, type: string, res: Response) {
  const b = get(s.bookings, id)
  check(canRead(s, u, b), 'Private document.', 403)
  const records: Record<string, any> = {
    agreement: b.termsAt,
    receipt: b.captured,
    invoice: b.invoice,
    credit: b.refund,
    adjustment: b.damage,
    statement: b.captured,
    handover: b.proof,
    return: b.after,
  }
  check(Object.hasOwn(records, type) && records[type], 'This document is not ready.', 404)
  if (type === 'statement') requireRole(u, 'admin', 'owner')
  if (u.role === 'driver') check(type === 'handover', 'This is a financial document.', 403)
  const file = new PDFDocument({ size: 'LETTER', margin: 48, info: { Title: 'Rentora sample ' + type } })
  res.type('pdf')
  res.set('Content-Disposition', 'attachment; filename="Rentora-' + id + '-' + type + '.pdf"')
  file.pipe(res)
  const q = type === 'invoice' ? b.invoice : b.quote
  const label = (text: string) =>
    file.font('Helvetica-Bold').fontSize(11).fillColor('#16644c').text(text).moveDown(0.4)
  const row = (text: string) =>
    file.font('Helvetica').fillColor('#273832').fontSize(11).text(text, { lineGap: 3 })
  const item = (text: string, n: number) => {
    const y = file.y
    file.font('Helvetica').fontSize(11).fillColor('#273832').text(text, 48, y, { width: 375 })
    const bottom = file.y
    file.text(money(n), 430, y, { width: 128, align: 'right' })
    file.x = 48
    file.y = Math.max(bottom, file.y) + 5
  }
  file
    .font('Helvetica-Bold')
    .fontSize(25)
    .fillColor('#123B32')
    .text('Rentora   /   ' + type.toUpperCase())
    .moveDown(0.4)
  label('SAMPLE DOCUMENT     /     SIMULATED TRANSACTIONS     /     ' + b.id)
  row(get(s.vendors, b.vendorId).name + '   |   ' + b.renterName)
  row(format(q.start) + '   -   ' + format(q.end))
  row(b.mode === 'pickup' ? get(s.branches, b.branchId).address : b.address)
  file.moveDown()
  if (type === 'handover' || type === 'return') {
    const data = type === 'return' ? b.after : b.proof
    label(format(data.at))
    for (const reading of data.readings || [data])
      row(reading.serial + ' / ' + reading.hours + ' h / ' + reading.fuel + '% fuel / ' + reading.condition)
    row(data.checklist.join('  |  '))
    row(data.notes)
    row('Acknowledged: ' + (data.ack ? 'Yes' : 'No'))
    for (const photo of data.photos) row('Evidence: ' + photo.split('/').pop())
  } else {
    label('RENTAL DETAILS')
    for (const l of q.lines) item(l.qty + ' x ' + l.title + ' (' + l.rate + ')', l.rental)
    item('Delivery', q.delivery)
    item('Collection', q.collection)
    item('Accessories and extra charges', q.addons + q.extra)
    item('Rental total', q.total)
    item('Separate refundable authorisation', q.deposit)
    if (type !== 'invoice' && type !== 'agreement') {
      file.moveDown()
      label('SETTLEMENT')
      item('Gross rental captures', b.captured)
      item('Refunds / reversals', -b.refund)
      item('Damage adjustment', b.damage)
      item('Renter cost', b.captured - b.refund + b.damage)
      item('Deposit still held', b.held)
      item('Deposit released', b.released)
      if (type === 'statement') {
        item('Platform fee on rental', b.fee)
        item('Vendor entitlement', b.net)
        item('Simulated disbursement', b.payout === 'paid' ? b.net : 0)
        row('Payout: ' + b.payout)
      }
    }
    if (type === 'agreement') {
      label('RENTAL AGREEMENT')
      row('Allocated assets: ' + unitIds(b).join(', '))
      row('Accepted ' + format(b.termsAt))
    }
    file.moveDown()
    label('TERMS   /   VERSION ' + q.policyVersion)
    row(q.terms)
    row('Cancellation deadline: ' + format(q.deadline))
  }
  file.moveDown()
  label('Rentora  /  Fictional equipment and people  /  No real charges')
  file.end()
}
export function csv(u: any, v: any) {
  requireRole(u, 'owner', 'admin', 'fleet')
  const fields = [
    'id',
    'vendorId',
    'branchId',
    'start',
    'end',
    'status',
    ...(u.role === 'fleet'
      ? []
      : ['captured', 'refund', 'held', 'released', 'damage', 'fee', 'net', 'payout']),
  ]
  const escape = (str: any) =>
    '"' +
    String(str ?? '')
      .replace(/^([=+@\-\t\r])/, "'$1")
      .replaceAll('"', '""') +
    '"'
  return [fields.join(','), ...v.bookings.map((b: any) => fields.map((k) => escape(b[k])).join(','))].join(
    '\r\n',
  )
}
export function sampleArt(i: number) {
  const names = [
    'Left panel',
    'Boom &amp; hydraulics',
    'Tracks',
    'Cracked panel',
    'Cab controls',
    'Yard check',
  ]
  const color = ['#ed9b37', '#e9ad3d', '#cc9039', '#ec9b37', '#e5a034', '#d99836'][i - 1]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#b2ced2"/><stop offset="1" stop-color="#f4e6ce"/></linearGradient></defs><path fill="url(#sky)" d="M0 0h480v320H0z"/><path fill="#b1afa2" d="M0 188l480-38v180H0z"/><g transform="translate(${(i % 2) * 30 - 10} ${(i % 3) * 9 - 10})"><rect x="68" y="177" width="317" height="80" rx="38" fill="#222c2e"/><path d="M110 219h238" stroke="#6f7370" stroke-linecap="round" stroke-width="45"/><path d="M110 219h238" stroke="#303835" stroke-linecap="round" stroke-width="22" stroke-dasharray="1 39"/><path fill="#273b39" d="M176 37h106l40 118H177z"/><path fill="#76989e" d="M186 48h88l28 94H186z"/><path fill="${color}" d="M50 116h146l26 27h104v49H48zM295 72l49-50 99 47-10 144h-26l-4-121-57-26-17 74z"/><path stroke="#303937" stroke-width="8" d="M65 130h90m-90 15h90m-90 15h90"/><path fill="#394344" d="M368 191l88 4-11 56h-97z"/>${i === 4 ? '<path d="M286 143l-9 12-14 4 7 10-17 17m17-17 18-3" stroke="#383431" stroke-width="4" fill="none"/>' : ''}</g><path fill="#123b32" d="M0 274h480v46H0z"/><text x="20" y="303" font-size="17" font-family="sans-serif" fill="white">SAMPLE   /   0${i}    ·    ${names[i - 1]}</text></svg>`
}
