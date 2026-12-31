'use client'
import { A, Btn, Form, Field, Tag, useApp } from './ui'
import { type Row, today } from '../lib/common'
import { money, totals } from '../lib/farm'
import { comparisons } from '../lib/offers'
import { ArrowRight, CalendarDays, Package, ReceiptText, Check } from 'lucide-react'
export function Compare({ quotes }: { quotes: Row[] }) {
  return (
    <>
      {comparisons(quotes).map(({ ranked, best, difference, second }) => (
        <section key={best.id} className="quoteCompare">
          <div className="spread">
            <strong>
              {best.title} · {best.qty} × {best.unit}
            </strong>
            <Tag>{difference ? money(difference, best.currency) + ' lower' : 'Equal totals'}</Tag>
          </div>
          <small>
            {best.business}{' '}
            {difference ? 'has the lower delivered total' : 'ties on delivered price'} against{' '}
            {second!.business}. Check specifications, timing and terms.
          </small>
          {ranked.map((q) => (
            <div key={q.id} className="offerLine">
              <div className="offerName">
                <b>{q.business}</b>
                <div
                  className="priceSplit"
                  role="img"
                  aria-label="Goods and delivery as shares of total"
                >
                  <i
                    style={{
                      width:
                        ((q.amount - q.shipping) / ranked[ranked.length - 1].amount) * 100 + '%',
                    }}
                  />
                  <span
                    style={{ width: (q.shipping / ranked[ranked.length - 1].amount) * 100 + '%' }}
                  />
                </div>
                <small>
                  {q.eta || 'Delivery date unspecified'} ·{' '}
                  {q.expires ? 'Through ' + q.expires + ' UTC' : 'Check validity'}
                </small>
              </div>
              <div>
                <b>{money(q.amount, q.currency)}</b>
                <small>
                  Goods {money(q.amount - q.shipping, q.currency)} + freight{' '}
                  {money(q.shipping, q.currency)}
                </small>
                <small>
                  {money(q.amount / q.qty, q.currency)} / {q.unit}
                </small>
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  )
}
export function Connections({
  r,
  show,
  ask,
}: {
  r: Row
  show: (r: Row) => void
  ask: (s: string) => void
}) {
  const { d, open, run, busy } = useApp()
  const ar = r.lang === 'ar'
  const t = (en: string, arabic: string) => (ar ? arabic : en)
  const group = r.decisions?.flatMap((g: Row) => g.evaluated) || []
  const match = (id: string) => group.find((x: Row) => x.id === id)
  const owner = !d.access || d.access === 'Owner',
    zone = d.farm.zone
  const time = (v: string) =>
    new Date(v).toLocaleString(ar ? 'ar' : 'en', {
      timeZone: zone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  const prepare = async (p: Row) => {
    const x = await run('prepareOne', { ...p, lang: r.lang })
    if (x) show({ ...x, query: r.query, lang: r.lang })
  }
  const animals = (species?: string) =>
    d.animals
      .filter((a: Row) => !species || species.includes(a.species))
      .map((a: Row) => [a.id, a.name + ' · ' + a.tag])
  const appointment = (v: Row) =>
    open(
      <>
        <h2>{t('Request a visit', 'طلب زيارة')}</h2>
        <p>
          {v.name} · USD {v.fee} · {zone}
        </p>
        <Form
          button={t('Preview visit request', 'معاينة طلب الزيارة')}
          submit={(p: Row) => prepare({ ...p, tool: 'request_vet_appointment', vet: v.id })}
        >
          <Field
            name="animal"
            label={t('Animal', 'الحيوان')}
            options={
              r.animal
                ? animals(v.species).filter(([id]: string[]) => id === r.animal)
                : [['', t('Select animal', 'اختر الحيوان')], ...animals(v.species)]
            }
            value={r.animal}
          />
          <Field name="service" label={t('Service', 'الخدمة')} options={v.services} />
          <Field
            name="start"
            label={t('Available times · ', 'المواعيد المتاحة · ') + zone}
            wide
            options={v.times.map((x: string) => [x, time(x)])}
          />
          <Field
            name="concern"
            label={t('What should the vet review?', 'ما الذي يجب على الطبيب مراجعته؟')}
            wide
            type="area"
            maxLength={800}
            value={r.subject}
          />
          <label className="cloudOpt wide">
            <input name="share" type="checkbox" required />
            {t(
              'I agree to share this animal’s history and files with ' +
                v.name +
                ' through the visit and for 30 days afterwards.',
              'أوافق على مشاركة السجل والملفات مع ' + v.name + ' حتى ٣٠ يوماً بعد الزيارة.',
            )}
          </label>
        </Form>
      </>,
    )
  const request = (l: Row) =>
    open(
      <>
        <h2>{t('Request a quote', 'طلب عرض سعر')}</h2>
        <p>
          {l.business} · {l.title} · {l.unit}
        </p>
        <Form
          button={t('Preview quote request', 'معاينة طلب عرض السعر')}
          submit={(p: Row) => prepare({ ...p, listing: l.id, tool: 'request_supplier_quote' })}
        >
          <Field
            name="qty"
            label={t('Quantity · minimum ', 'الحد الأدنى للكمية · ') + l.minimum}
            type="number"
            value={l.minimum}
            min={l.minimum}
            max={100000}
          />
          <Field
            name="animal"
            label={t('Private farm link', 'رابط خاص بالمزرعة')}
            optional
            options={[['', t('Whole farm', 'كل المزرعة')], ...animals()]}
            value={r.animal}
          />
          <Field
            name="message"
            label={t('Message to supplier', 'رسالة للمورد')}
            type="area"
            wide
            maxLength={600}
            value={t(
              'Please confirm the delivered total, delivery date and offer expiry.',
              'يرجى تأكيد التكلفة الإجمالية مع التوصيل والموعد وتاريخ انتهاء العرض.',
            )}
          />
          <small className="wide">
            {t(
              'Keep animal and personal details out of this message.',
              'تجنب إدراج السجلات والبيانات الشخصية في الرسالة.',
            )}
          </small>
        </Form>
      </>,
    )
  return (
    <>
      {r.more?.length > 0 && (
        <details className="moreAnimals">
          <summary>Show {r.more.length} more animals</summary>
          {r.more.map((a: Row) => (
            <A key={a.link} href={a.link} cls="oneItem">
              <b>{a.label}</b>
              {a.detail}
            </A>
          ))}
        </details>
      )}
      {r.vets && (
        <div className="row decisionActions">
          <Btn
            cls="secondary small"
            disabled={busy}
            click={() =>
              ask(
                t('Cheapest virtual vet tomorrow', 'أرخص طبيب افتراضي غداً') +
                  (r.animal ? ' ' + d.animals.find((a: Row) => a.id === r.animal)?.tag : ''),
              )
            }
          >
            {t('Lowest fee tomorrow', 'الأرخص غداً')}
          </Btn>
          <Btn
            cls="secondary small"
            disabled={busy}
            click={() =>
              ask(
                t('Find the earliest available vet', 'ابحث عن طبيب') +
                  (r.animal ? ' ' + d.animals.find((a: Row) => a.id === r.animal)?.tag : ''),
              )
            }
          >
            {t('Earliest opening', 'أول موعد')}
          </Btn>
          {r.visitFilter && <small>{r.visitFilter}</small>}
        </div>
      )}
      {r.vets?.length > 0 && (
        <>
          <div className="spread">
            <b>
              {t('Available visits', 'المواعيد المتاحة')} · {r.visitCount}
            </b>
            <small>{zone}</small>
          </div>
          {r.vets.map((v: Row) => (
            <div className="offerLine" key={v.id}>
              <div>
                <b>
                  {v.name} · USD {v.fee}
                </b>
                <small>
                  {v.demo ? 'Demo · ' : ''}
                  {v.specialty} · {v.location} · {v.services.join(' / ')}
                </small>
                <small>{v.times.slice(0, 2).map(time).join(' or ') || 'No open times'}</small>
              </div>
              {owner && !!v.times.length && (
                <Btn cls="secondary small" click={() => appointment(v)}>
                  <CalendarDays size={16} />
                  {t('Choose time', 'اختر الوقت')}
                </Btn>
              )}
            </div>
          ))}
        </>
      )}
      {r.products && (
        <>
          {r.sample && (
            <div className="spread">
              <small>
                {t('Practice with two fictional delivered offers.', 'جرّب مقارنة عرضين تجريبيين.')}
              </small>
              <Btn
                disabled={busy}
                cls="secondary small"
                click={async () => {
                  if (await run('demoOffers', {})) await ask(r.query)
                }}
              >
                {t('Load sample quotes', 'تحميل العروض التجريبية')}
              </Btn>
            </div>
          )}
          {r.decisions?.length > 0 ? (
            <>
              <div className="row decisionActions">
                <Btn
                  cls="secondary small"
                  disabled={busy}
                  click={() =>
                    ask(
                      t(
                        'Compare feed quotes for delivery by tomorrow',
                        'قارن عروض العلف للتوصيل غداً',
                      ),
                    )
                  }
                >
                  {t('Need it by tomorrow', 'التوصيل غداً')}
                </Btn>
                <Btn
                  cls="secondary small"
                  disabled={busy}
                  click={() =>
                    ask(t('Compare feed offers with no limit', 'قارن عروض العلف بدون حد'))
                  }
                >
                  {t('Lowest total', 'أقل تكلفة')}
                </Btn>
              </div>
              {r.decisions.map((g: Row) => (
                <div key={g.title + g.currency} className="caseCard">
                  <div className="spread">
                    <b>{g.title}</b>
                    <small>{r.offerFilter}</small>
                  </div>
                  {g.alternatives?.length > 0 && (
                    <div className="stack">
                      <b>{t('Try changing one condition', 'جرّب تغيير شرط واحد')}</b>
                      {g.alternatives.map((o: Row) => (
                        <Btn
                          key={o.query}
                          cls="secondary small"
                          disabled={busy}
                          click={() => ask(o.query)}
                        >
                          {o.label} ↗
                        </Btn>
                      ))}
                    </div>
                  )}
                  {g.evaluated.map((e: Row) => {
                    const quote = r.quotes.find((q: Row) => q.id === e.id)
                    return (
                      <div className="offerLine choiceOffer" key={e.id}>
                        <div>
                          <b>
                            {e.business} · {money(e.amount, g.currency)}
                          </b>
                          <small>
                            {e.reason ||
                              (e.id === g.pick
                                ? t('Best match', 'الأنسب')
                                : t('Also fits', 'مناسب أيضاً'))}{' '}
                            · {e.date || t('Check delivery date', 'تحقق من تاريخ التوصيل')}
                          </small>
                          {quote && (
                            <>
                              <div className="priceSplit" aria-hidden="true">
                                <i
                                  style={{
                                    width:
                                      (100 * (quote.amount - quote.shipping)) /
                                        g.evaluated.at(-1).amount +
                                      '%',
                                  }}
                                />
                                <span
                                  style={{
                                    width: (100 * quote.shipping) / g.evaluated.at(-1).amount + '%',
                                  }}
                                />
                              </div>
                              <small>
                                {money(e.amount - quote.shipping, g.currency)} +{' '}
                                {money(quote.shipping, g.currency)} {t('delivery', 'للتوصيل')} ·{' '}
                                {money(e.amount / quote.qty, g.currency)} / {quote.unit}
                              </small>
                              <small>
                                {quote.expires &&
                                  t('Valid through ', 'صالح حتى ') + quote.expires + ' UTC'}{' '}
                                · {quote.terms} {quote.reply}
                              </small>
                            </>
                          )}
                        </div>
                        {quote && owner && !e.reason && (
                          <Btn
                            disabled={busy}
                            cls={e.id === g.pick ? 'primary small' : 'secondary small'}
                            click={() => prepare({ tool: 'create_order_request', enquiry: e.id })}
                          >
                            {t('Review order', 'مراجعة الطلب')}
                          </Btn>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </>
          ) : (
            <Compare quotes={r.quotes} />
          )}
          {r.quotes
            .filter((q: Row) => !match(q.id))
            .map((q: Row) => (
              <div key={q.id} className="offerLine">
                <div>
                  <b>
                    {q.business} · {money(q.amount, q.currency)}
                  </b>
                  <small>
                    {q.title} · {q.qty} × {q.unit} · {q.eta} {q.terms} {q.reply}
                  </small>
                </div>
                {owner && (
                  <Btn
                    cls="secondary small"
                    disabled={busy}
                    click={() => prepare({ tool: 'create_order_request', enquiry: q.id })}
                  >
                    {t('Review order', 'مراجعة الطلب')}
                  </Btn>
                )}
              </div>
            ))}
          {r.products.map((l: Row) => (
            <div key={l.id} className="offerLine">
              <div>
                <b>
                  {l.title} · {l.business}
                </b>
                <small>
                  {l.location} · {money(l.price, l.currency)} / {l.unit} · {l.stock}
                </small>
              </div>
              {owner && l.stock !== 'Out of stock' && (
                <Btn cls="secondary small" click={() => request(l)}>
                  {t('Get quote', 'طلب عرض')}
                </Btn>
              )}
            </div>
          ))}
        </>
      )}
      {!owner && (r.vets || r.products) && <small>A farm owner can send requests.</small>}
    </>
  )
}
export function CareTrail({ animal: a }: { animal: Row }) {
  const { d } = useApp()
  const related = (r: Row) => r.animal === a.id
  const care = d.records.filter(related),
    ap = d.appointments
      .filter(related)
      .sort((a: Row, b: Row) => b.updated.localeCompare(a.updated)),
    tasks = d.tasks.filter((t: Row) => related(t) && !t.done)
  const linked = new Set((d.farmLinks || []).filter(related).map((r: Row) => r.enquiry))
  const orders = d.enquiries.filter((r: Row) => linked.has(r.id))
  const spend = d.cash.filter((r: Row) => related(r) && r.direction === 'Expense')
  const url = '/farmer/one?animal=' + a.id
  return (
    <section className="trail">
      <div className="spread">
        <strong className="oneBrand">HERDORA ONE</strong>
        <A href={url + '&flow=visit'} cls="plain">
          Review history & find a vet <ArrowRight size={15} />
        </A>
      </div>
      <div className="trailSteps">
        <A href={url}>
          <Check size={18} />
          <span>
            Latest record<b>{care[0] ? care[0].kind + ' · ' + care[0].day : 'Check profile'}</b>
          </span>
        </A>
        <A href={url + '&flow=visit'}>
          <CalendarDays size={18} />
          <span>
            Vet visit
            <b>{ap[0] ? ap[0].status + ' · ' + ap[0].start.slice(0, 10) : 'Find a time'}</b>
          </span>
        </A>
        <A href={url + '&flow=feed'}>
          <Package size={18} />
          <span>
            Supply requests
            <b>{orders.length ? orders[0].title + ' · ' + orders[0].state : 'Compare feed'}</b>
          </span>
        </A>
        <A href={'/farmer/cashbook?animal=' + a.id}>
          <ReceiptText size={18} />
          <span>
            Recorded expenses<b>{spend.length ? totals(spend) : 'Add an entry'}</b>
          </span>
        </A>
      </div>
      {(tasks.length > 0 || orders.length > 0) && (
        <details>
          <summary>
            {tasks.length} open reminders · {orders.length} private supply links
          </summary>
          {tasks.map((t: Row) => (
            <A key={t.id} href="/farmer/tasks" cls="listrow">
              {t.due} · {t.title}
            </A>
          ))}
          {orders.map((q: Row) => (
            <A key={q.id} href="/farmer/market?view=requests" cls="listrow">
              {q.title} · {q.business} · {q.state}
            </A>
          ))}
        </details>
      )}
    </section>
  )
}
