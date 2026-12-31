'use client'
import { useState } from 'react'
import { useApp } from './ui'
import { money } from '../lib/farm'
import { economics } from '../lib/economics'
export function MarginTest() {
  const { d } = useApp()
  const [ticket, setTicket] = useState(100),
    [rate, setRate] = useState(d.plans.MarketFee as number),
    [refunds, setRefunds] = useState(0),
    [cost, setCost] = useState(3)
  const calc = economics({
    orders: 100,
    ticket,
    rate,
    processing: cost,
    support: 1,
    refunds,
    fixed: 0,
    monthly: d.plans.Supplier,
  })
  const usd = (v: number) => money(Math.round(v), 'USD')
  return (
    <section className="costTest marginTest stack">
      <label>
        Average order · {usd(ticket * 100)}
        <input
          type="range"
          min="25"
          max="1000"
          step="25"
          value={ticket}
          onChange={(e) => setTicket(Number(e.target.value))}
        />
      </label>
      <label>
        Supplier fee · {rate}%
        <input
          type="range"
          min="0"
          max={Math.max(12, d.plans.MarketFee)}
          step=".25"
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
        />
      </label>
      <label>
        Processing · {cost}%
        <input
          type="range"
          min="0"
          max="6"
          step=".25"
          value={cost}
          onChange={(e) => setCost(Number(e.target.value))}
        />
      </label>
      <label>
        Refunded orders · {refunds} / 100
        <input
          type="range"
          min="0"
          max="30"
          value={refunds}
          onChange={(e) => setRefunds(Number(e.target.value))}
        />
      </label>
      <output aria-live="polite">
        <span>
          Order volume <b>{usd(calc.volume)}</b>
        </span>
        <span>
          Fees after refunds <b>{usd(calc.fees)}</b>
        </span>
        <span>
          Processing & support <b>{usd(calc.variable)}</b>
        </span>
        <span>
          Contribution <b>{usd(calc.margin)}</b>
        </span>
        <small>Fee to cover variable costs · {calc.breakEven?.toFixed(2)}%</small>
      </output>
      <small>
        Hypothetical 100 orders with $1 support each. Processing on refunded orders is retained.
        Excludes overhead and taxes.
      </small>
    </section>
  )
}
