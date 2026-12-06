import { useEffect, useState } from 'react'
import { parseNewsDoc, type NewsDoc } from './news'

/** Un solo documento: `announcement/current`. Lo leen los usuarios con acceso y solo lo escribe el admin. */
export const NEWS_COLLECTION = 'announcement'
export const NEWS_DOC_ID = 'current'

/** Firebase se carga al usarse: el inicio no lo inicializa solo por importarse. */
async function firestore() {
  const [fs, { db }] = await Promise.all([import('firebase/firestore'), import('../../auth/firebase')])
  return { fs, db }
}

export function subscribeNews(onChange: (doc: NewsDoc | null) => void, onError: (e: unknown) => void): () => void {
  let cancelled = false
  let stop: (() => void) | null = null
  firestore()
    .then(({ fs, db }) => {
      if (cancelled) return
      stop = fs.onSnapshot(
        fs.doc(db, NEWS_COLLECTION, NEWS_DOC_ID),
        (snap) => onChange(snap.exists() ? (parseNewsDoc(snap.data()) ?? null) : null),
        onError,
      )
    })
    .catch(onError)
  return () => {
    cancelled = true
    stop?.()
  }
}

export async function saveNews(doc: NewsDoc): Promise<void> {
  const { fs, db } = await firestore()
  await fs.setDoc(fs.doc(db, NEWS_COLLECTION, NEWS_DOC_ID), doc)
}

/** Vuelve al texto de la versión publicada borrando el del admin. */
export async function clearNews(): Promise<void> {
  const { fs, db } = await firestore()
  await fs.deleteDoc(fs.doc(db, NEWS_COLLECTION, NEWS_DOC_ID))
}

/** Texto del admin en vivo; si no se puede leer se usa el de la versión. */
export function useNewsDoc(enabled: boolean): NewsDoc | null {
  const [remote, setRemote] = useState<NewsDoc | null>(null)
  useEffect(() => {
    if (!enabled) {
      setRemote(null)
      return
    }
    return subscribeNews(setRemote, () => setRemote(null))
  }, [enabled])
  return remote
}
