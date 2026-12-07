import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { NewsDoc } from './news'

vi.mock('../../app/useRoute', () => ({ useRoute: () => ({ route: 'home', navigate: vi.fn() }) }))
vi.mock('../../persistence/snapshotStore', () => ({ latestPerTool: vi.fn().mockResolvedValue([]), markFreshStart: vi.fn() }))
const toastFn = vi.hoisted(() => vi.fn())
vi.mock('../../ui/toastStore', () => ({ toast: toastFn }))
vi.mock('../badgeService', () => ({ useToolBadges: () => ({}), saveBadge: vi.fn() }))
vi.mock('../../persistence/preferences', () => ({
  loadPreference: vi.fn().mockResolvedValue(undefined),
  savePreference: vi.fn().mockResolvedValue(undefined),
}))
const svc = vi.hoisted(() => ({ useNewsDoc: vi.fn(), saveNews: vi.fn(), clearNews: vi.fn() }))
vi.mock('./newsService', () => svc)

import { HomePage } from '../HomePage'
import { SessionProvider } from '../../auth/session'
import { UidProvider } from '../../persistence/uidContext'
import { RELEASE_NEWS, type ReleaseNews } from './whatsNew'

const DAY = 86_400_000
const release: ReleaseNews = {
  ...RELEASE_NEWS, id: 'r1', publishedAt: '2026-12-05', days: 14,
  // Texto propio: el de la versión cambia en cada publicación.
  items: { es: ['**Elige tus colores:** junto al botón de tema.'], en: ['**Pick your colors:** next to the theme button.'] },
}
const published = Date.parse('2026-12-05T00:00:00')
const user = { uid: 'u1', email: 'a@b.com', displayName: 'Ana', emailVerified: true }

function renderHome({ isAdmin = false, now = published + DAY } = {}) {
  return render(
    <SessionProvider session={{ user, isAdmin }}>
      <UidProvider uid="u1">
        <HomePage release={release} now={now} />
      </UidProvider>
    </SessionProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  svc.useNewsDoc.mockReturnValue(null)
  svc.saveNews.mockResolvedValue(undefined)
  svc.clearNews.mockResolvedValue(undefined)
})

test('muestra la novedad de la versión con su texto', () => {
  renderHome()
  expect(screen.getByRole('status', { name: '' })).toHaveTextContent(release.title.es)
  expect(screen.getByText(/Elige tus colores:/)).toBeInTheDocument()
})

test('«Entendido» recoge el anuncio y no vuelve a abrirse en la siguiente visita', async () => {
  const first = renderHome()
  await userEvent.click(screen.getByRole('button', { name: 'Entendido' }))
  expect(screen.queryByText(/Elige tus colores:/)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Ver novedades/ })).toBeInTheDocument()
  first.unmount()
  renderHome()
  expect(screen.queryByText(/Elige tus colores:/)).not.toBeInTheDocument()
})

test('un texto nuevo del admin vuelve a abrirse aunque ya se hubiera pulsado «Entendido»', async () => {
  const first = renderHome()
  await userEvent.click(screen.getByRole('button', { name: 'Entendido' }))
  first.unmount()
  const edited: NewsDoc = { baseId: 'r1', id: 'r1:2', title: 'Aviso', tag: '', items: ['Mantenimiento el viernes'], publishedAt: published, days: 14, visible: true }
  svc.useNewsDoc.mockReturnValue(edited)
  renderHome()
  expect(screen.getByText('Mantenimiento el viernes')).toBeInTheDocument()
})

test('vencido o quitado no se muestra', () => {
  renderHome({ now: published + 15 * DAY })
  expect(screen.queryByText(/Elige tus colores:/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Ver novedades/ })).not.toBeInTheDocument()
})

test('quitado por el admin no se muestra aunque no haya vencido', () => {
  svc.useNewsDoc.mockReturnValue({ baseId: 'r1', id: 'r1:3', title: 'x', tag: '', items: ['y'], publishedAt: published, days: 14, visible: false })
  renderHome()
  expect(screen.queryByRole('button', { name: 'Entendido' })).not.toBeInTheDocument()
})

test('el usuario normal no ve la etiqueta de caducidad ni el editor', async () => {
  renderHome()
  expect(screen.queryByText(/solo tú lo ves/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }))
  expect(screen.queryByRole('region', { name: 'Anuncio de novedades' })).not.toBeInTheDocument()
})

test('el admin ve los días que faltan y el editor en Personalizar', async () => {
  renderHome({ isAdmin: true })
  expect(screen.getByText('Se oculta en 13 días · solo tú lo ves')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Anuncio de novedades' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }))
  expect(screen.getByRole('region', { name: 'Anuncio de novedades' })).toBeInTheDocument()
})

test('el admin guarda un texto nuevo con id distinto y sin tocar la fecha de publicación', async () => {
  renderHome({ isAdmin: true })
  await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }))
  const box = screen.getByLabelText(/Una novedad por línea/)
  await userEvent.clear(box)
  await userEvent.type(box, 'Solo esto')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(svc.saveNews).toHaveBeenCalled())
  const saved = svc.saveNews.mock.calls[0][0] as NewsDoc
  expect(saved).toMatchObject({ baseId: 'r1', items: ['Solo esto'], publishedAt: published, days: 14, visible: true })
  expect(saved.id).not.toBe('r1')
})

test('«Publicar de nuevo» reinicia el plazo desde ahora y lo vuelve a mostrar', async () => {
  const now = published + 20 * DAY
  renderHome({ isAdmin: true, now })
  await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }))
  expect(screen.getByRole('status', { name: '' })).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Publicar de nuevo' }))
  await waitFor(() => expect(svc.saveNews).toHaveBeenCalled())
  expect(svc.saveNews.mock.calls[0][0]).toMatchObject({ publishedAt: now, visible: true })
})

test('«Quitar anuncio» lo oculta y «Volver al texto de esta versión» borra el del admin', async () => {
  svc.useNewsDoc.mockReturnValue({ baseId: 'r1', id: 'r1:2', title: 'Aviso', tag: '', items: ['Algo'], publishedAt: published, days: 14, visible: true })
  renderHome({ isAdmin: true })
  await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }))
  await userEvent.click(screen.getByRole('button', { name: 'Quitar anuncio' }))
  await waitFor(() => expect(svc.saveNews).toHaveBeenCalledWith(expect.objectContaining({ visible: false })))
  await userEvent.click(screen.getByRole('button', { name: 'Volver al texto de esta versión' }))
  await waitFor(() => expect(svc.clearNews).toHaveBeenCalled())
})

test('no guarda sin novedades y avisa', async () => {
  renderHome({ isAdmin: true })
  await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }))
  await userEvent.clear(screen.getByLabelText(/Una novedad por línea/))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(svc.saveNews).not.toHaveBeenCalled()
  expect(toastFn).toHaveBeenCalledWith('error', expect.stringContaining('novedades'))
})
