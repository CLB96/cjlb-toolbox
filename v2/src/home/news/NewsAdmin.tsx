import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n/useI18n'
import { Button } from '../../ui/Button'
import { toast } from '../../ui/toastStore'
import {
  MAX_DAYS,
  MAX_ITEMS,
  MAX_ITEM_LENGTH,
  MAX_TAG_LENGTH,
  MAX_TITLE_LENGTH,
  daysLeft,
  endsAt,
  isExpired,
  linesToItems,
  type NewsDoc,
  type ResolvedNews,
} from './news'
import { clearNews, saveNews } from './newsService'
import type { ReleaseNews } from './whatsNew'

const DURATIONS = [7, 14, 30, 0] as const

interface Props {
  release: ReleaseNews
  news: ResolvedNews
  now: number
}

/** Editor del anuncio para el admin: texto, cuánto tiempo se muestra y si está visible. */
export function NewsAdmin({ release, news, now }: Props) {
  const { t, lang } = useI18n()
  const [title, setTitle] = useState(news.title)
  const [tag, setTag] = useState(news.tag)
  const [text, setText] = useState(news.items.join('\n'))
  const [days, setDays] = useState(news.days)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setTitle(news.title)
    setTag(news.tag)
    setText(news.items.join('\n'))
    setDays(news.days)
  }, [news.id, news.title, news.tag, news.items, news.days])

  const items = linesToItems(text)
  const textChanged = title !== news.title || tag !== news.tag || items.join('\n') !== news.items.join('\n')
  const date = (ms: number) => new Date(ms).toLocaleDateString(lang === 'es' ? 'es-MX' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })

  const state = (() => {
    if (!news.visible) return t('home.news.admin.stateHidden')
    const end = endsAt(news)
    if (end === null) return t('home.news.admin.stateNoEnd')
    if (isExpired(news, now)) return t('home.news.admin.stateExpired', { date: date(end) })
    return t('home.news.admin.stateEnds', { date: date(end), n: daysLeft(news, now) ?? 0 })
  })()

  const run = async (build: () => NewsDoc | null, success: string) => {
    setBusy(true)
    try {
      const doc = build()
      if (doc === null) {
        await clearNews()
      } else {
        await saveNews(doc)
      }
      toast('ok', success)
    } catch {
      toast('error', t('home.news.admin.saveFailed'))
    } finally {
      setBusy(false)
    }
  }

  const draft = (over: Partial<NewsDoc>): NewsDoc => ({
    baseId: release.id,
    id: textChanged ? `${release.id}:${now}` : news.id,
    title: title.trim(),
    tag: tag.trim(),
    items,
    publishedAt: news.publishedAt,
    days,
    visible: news.visible,
    ...over,
  })

  const invalid = items.length < 1 || items.length > MAX_ITEMS || title.trim() === ''
  const save = (over: Partial<NewsDoc>, ok: string) => {
    if (invalid) {
      toast('error', t('home.news.admin.invalid', { max: MAX_ITEMS }))
      return
    }
    void run(() => draft(over), ok)
  }

  return (
    <section className="news-admin glass" aria-label={t('home.news.admin.title')}>
      <h2 className="news-admin__title">{t('home.news.admin.title')}</h2>
      <p className="news-admin__hint">{t('home.news.admin.hint')}</p>
      <label className="news-admin__field">
        {t('home.news.admin.titleLabel')}
        <input value={title} maxLength={MAX_TITLE_LENGTH} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="news-admin__field">
        {t('home.news.admin.tagLabel')}
        <input value={tag} maxLength={MAX_TAG_LENGTH} onChange={(e) => setTag(e.target.value)} />
      </label>
      <label className="news-admin__field">
        {t('home.news.admin.itemsLabel', { max: MAX_ITEMS })}
        <textarea value={text} rows={6} maxLength={MAX_ITEMS * (MAX_ITEM_LENGTH + 1)} onChange={(e) => setText(e.target.value)} />
      </label>
      <fieldset className="news-admin__days">
        <legend>{t('home.news.admin.duration')}</legend>
        {DURATIONS.map((d) => (
          <label key={d} className="news-admin__opt">
            <input type="radio" name="news-days" checked={days === d} onChange={() => setDays(Math.min(d, MAX_DAYS))} />
            {d === 0 ? t('home.news.admin.noEnd') : t('home.news.admin.days', { n: d })}
          </label>
        ))}
      </fieldset>
      <p className="news-admin__state" role="status">{state}</p>
      <div className="news-admin__actions">
        <Button variant="primary" disabled={busy} onClick={() => save({}, t('home.news.admin.saved'))}>
          {t('home.news.admin.save')}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => save({ id: `${release.id}:${now}`, publishedAt: now, visible: true }, t('home.news.admin.republished'))}>
          {t('home.news.admin.republish')}
        </Button>
        {news.visible && (
          <Button variant="ghost" disabled={busy} onClick={() => save({ visible: false }, t('home.news.admin.removed'))}>
            {t('home.news.admin.remove')}
          </Button>
        )}
        {news.custom && (
          <Button variant="ghost" disabled={busy} onClick={() => void run(() => null, t('home.news.admin.resetDone'))}>
            {t('home.news.admin.reset')}
          </Button>
        )}
      </div>
    </section>
  )
}
