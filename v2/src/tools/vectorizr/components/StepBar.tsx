import { StepPill } from '../../../ui/StepPill'
import { useVectorizr, useVectorizrApi } from '../VectorizrStoreProvider'
import { useVzT } from '../i18n'

/** Paso actual de VectoriZr en la pastilla compartida, con la flecha que vuelve un paso (único «Volver» entre pasos). */
export function StepBar() {
  const { t } = useVzT()
  const api = useVectorizrApi()
  const step = useVectorizr((s) => s.step)
  const exported = useVectorizr((s) => s.exported)
  const labels = t('steps').split('|')
  return (
    <StepPill
      labels={labels}
      step={step}
      done={step === labels.length && exported}
      counter={(n, total) => t('stepOf', n, total)}
      groupLabel={t('stepsLabel')}
      onBack={() => api.getState().setStep(Math.max(1, step - 1) as 1 | 2 | 3)}
      backLabel={t('stepBack')}
    />
  )
}
