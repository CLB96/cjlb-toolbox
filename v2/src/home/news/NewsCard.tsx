import { Fragment, useEffect, useState } from 'react'
import { useI18n } from '../../i18n/useI18n'
import { Button } from '../../ui/Button'
import { daysLeft, hasSeen, markSeen, type ResolvedNews } from './news'
import './news.css'

const BOLD = /\*\*(.+?)\*\*/g

/** `**texto**` se pinta en negritas; el resto es texto plano (sin innerHTML). */
export function NewsText({ text }: { text: string }) {
  const parts = text.split(BOLD)
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>))}
    </>
  )
}

interface Props {
  news: ResolvedNews
  uid: string
  isAdmin: boolean
  now: number
  /** Columnas que ocupa en la rejilla; `null` = fila completa. */
  span: number | null
}

export function NewsCard({ news, uid, isAdmin, now, span }: Props) {
  const { t } = useI18n()
  const [open, setOpen] = useState(() => !hasSeen(uid, news.id))

  useEffect(() => {
    setOpen(!hasSeen(uid, news.id))
  }, [uid, news.id])

  const dismiss = () => {
    markSeen(uid, news.id)
    setOpen(false)
  }
  const left = daysLeft(news, now)
  const chip = left === null ? t('home.news.chipNoEnd') : t('home.news.chipLeft', { n: left })

  return (
    <section className="news" aria-label={t('home.news.label')} style={{ gridColumn: span === null ? '1 / -1' : `span ${span}` }}>
      <button type="button" className="news__mascot" onClick={() => setOpen(true)} tabIndex={-1} aria-hidden="true">
        <img src="/saludando.png" alt="" width={177} height={236} />
      </button>
      {open ? (
        <div className="news__bubble" role="status">
          <h2 className="news__title">
            {news.title}
            {news.tag !== '' && <span className="news__tag">{news.tag}</span>}
          </h2>
          {isAdmin && <span className="news__chip">{chip}</span>}
          <ul className="news__list">
            {news.items.map((item, i) => (
              <li key={i}>
                <NewsText text={item} />
              </li>
            ))}
          </ul>
          <Button variant="primary" onClick={dismiss}>
            {t('home.news.dismiss')}
          </Button>
        </div>
      ) : (
        <button type="button" className="news__mini" onClick={() => setOpen(true)}>
          👋 {t('home.news.show')}
        </button>
      )}
    </section>
  )
}
