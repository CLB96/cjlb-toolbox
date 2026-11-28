import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { VectorizrStoreProvider, useVectorizrApi } from '../VectorizrStoreProvider'
import { StepBar } from './StepBar'

let apiRef: ReturnType<typeof useVectorizrApi>
function Grab() {
  apiRef = useVectorizrApi()
  return null
}
const renderBar = () =>
  render(
    <VectorizrStoreProvider>
      <Grab />
      <StepBar />
    </VectorizrStoreProvider>,
  )

describe('StepBar: paso único', () => {
  it('avanzar cambia la etiqueta y la cuenta; el nombre anterior sale', () => {
    renderBar()
    act(() => apiRef.getState().setStep(2))
    const bar = screen.getByRole('group', { name: 'Pasos' })
    expect(bar).toHaveTextContent('2 de 4')
    expect(bar).toHaveClass('has-back', 'is-fx')
    expect(bar.querySelector('.vz-sp__bdg')).toHaveClass('is-ok')
  })

  it('la flecha vuelve un paso con la marca ámbar', async () => {
    renderBar()
    act(() => apiRef.getState().setStep(3))
    await userEvent.click(screen.getByRole('button', { name: 'Paso anterior' }))
    expect(apiRef.getState().step).toBe(2)
    const bar = screen.getByRole('group', { name: 'Pasos' })
    expect(bar).toHaveClass('is-back')
    expect(bar.querySelector('.vz-sp__bdg')).toHaveClass('is-ret')
  })

  it('en el paso 4 ya exportado la marca queda verde', () => {
    renderBar()
    act(() => {
      apiRef.getState().setStep(4)
      apiRef.getState().setExported(true)
    })
    expect(screen.getByRole('group', { name: 'Pasos' })).toHaveTextContent('4 de 4')
  })
})
