import { fmt } from './whole.ts'
import type { Row } from './common.ts'

// This document contains only a named water source, its modelled amounts and the farm day.
const safe = (x: string) => x.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export function planCard(p: Row, progress = 1) {
  const amber = '#ffcd65',
    mint = '#9fe4bf',
    cream = '#fffbed',
    pine = '#103d34'
  const text = (
    x: number,
    y: number,
    copy: string,
    size = 24,
    fill = pine,
    bold = 400,
    align = 'start',
  ) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    fill +
    '" font-size="' +
    size +
    '" font-weight="' +
    bold +
    '" text-anchor="' +
    align +
    '">' +
    safe(copy) +
    '</text>'
  const box = (x: number, y: number, w: number, h: number, c: string, r = 12) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" rx="' +
    r +
    '" fill="' +
    c +
    '"/>'
  const money = (n: number | null) => (n == null ? 'Check price' : p.currency + ' ' + n.toFixed(2))
  const max = Math.max(1, p.opening, ...p.daily)
  const title = String(p.name).length > 25 ? String(p.name).slice(0, 24) + '…' : p.name
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" font-family="Inter, Arial, sans-serif">' +
    box(0, 0, 1280, 720, cream, 0) +
    text(55, 62, 'HERDORA  /  ONE     +     WATER PLAN', 23, pine, 700) +
    text(1225, 62, p.day + '    /    SIMULATION', 20, pine, 700, 'end') +
    text(55, 140, title, 48, pine, 700) +
    text(
      1225,
      135,
      'Demand ' + fmt(p.need) + ' L    ·    Opening ' + fmt(p.opening) + ' L',
      25,
      pine,
      500,
      'end',
    ) +
    box(54, 180, 543, 425, pine, 22) +
    text(86, 229, 'Before additional deliveries', 24, mint, 700) +
    text(86, 291, fmt(p.short) + ' L short', 43, cream, 700) +
    text(86, 332, fmt(p.blocked) + ' L blocked by equipment', 21, cream) +
    p.daily
      .map((n: number, i: number) => {
        const h = Math.max(4, (n / max) * 146 * Math.min(1, Math.max(0, progress * 2 - i / 7)))
        return (
          box(86 + i * 70, 525, 52, 4, '#457565', 1) +
          box(86 + i * 70, 529 - h, 52, h, n > 0 ? mint : amber, 5) +
          text(112 + i * 70, 562, 'D' + (i + 1), 18, cream, 600, 'middle')
        )
      })
      .join('') +
    p.choices
      .map((o: Row, i: number) => {
        const y = 180 + 218 * i
        return (
          box(618, y, 608, 207, p.recommended === o.strategy ? '#d8efd9' : '#edece2', 20) +
          text(
            645,
            y + 42,
            o.strategy ? 'Current irrigation' : '10% less irrigation',
            24,
            pine,
            700,
          ) +
          text(
            1195,
            y + 42,
            p.recommended === o.strategy ? 'BEST FIT' : o.possible ? 'ALTERNATIVE' : 'CHECK',
            17,
            '#346449',
            700,
            'end',
          ) +
          text(645, y + 100, fmt(o.litres) + ' L extra', 33, pine, 700) +
          text(645, y + 140, 'Order estimate    ' + money(o.quote), 21, pine) +
          text(645, y + 175, 'Weekly costs       ' + money(o.operating), 21, pine) +
          (o.window?.deadline ? text(1195, y+136, 'Arrive by', 17, pine, 600,'end')+text(1195,y+172,o.window.deadline,19,pine,700,'end') : '')
        )
      })
      .join('') +
    text(
      55,
      651,
      'Reserve target ' +
        fmt(p.input.reserve ? p.reserve : 0) +
        ' L     /     Delivery in ' +
        (p.lead + p.input.delay) +
        ' days     /     Demand +' +
        p.input.scenario.heat +
        '%     /     Feed price +' +
        p.input.scenario.feed +
        '%',
      21,
      pine,
      600,
    ) +
    text(
      55,
      690,
      'Review prices, stock and field needs first. Weekly costs include water consumed. No order has been placed.',
      19,
      pine,
    ) +
    '</svg>'
  )
}
