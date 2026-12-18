import { Button } from '../../../../ui/Button'
import { FloatField } from '../../../../ui/FloatField'
import { useVzT } from '../../i18n'
import type { SheetSize, usePerspective } from './usePerspective'

type Persp = ReturnType<typeof usePerspective>

/** Cuerpo del panel «Corregir perspectiva» en el modo «Con hoja»: tamaño de la hoja, orientación detectada, escala y coincidencia. */
export function SheetPanelBody({ persp }: { persp: Persp }) {
  const { t } = useVzT()
  const sheet = persp.sheet
  return (
    <>
      <p className="vz-muted vz-small">{t('sheetHelp')}</p>
      <FloatField label={t('sheetSize')} select>
        <select value={persp.sheetSize} onChange={(e) => persp.setSheetSize(e.target.value as SheetSize)}>
          <option value="letter">{t('sheetLetter')}</option>
          <option value="a4">{t('sheetA4')}</option>
          <option value="other">{t('sheetOther')}</option>
        </select>
      </FloatField>
      {persp.sheetSize === 'other' && (
        <div className="vz-dialog-row">
          <FloatField label={t('sheetWidth')}>
            <input type="number" min="0" step="any" value={persp.sheetW} onChange={(e) => persp.setSheetW(e.target.value)} />
          </FloatField>
          <FloatField label={t('sheetHeight')}>
            <input type="number" min="0" step="any" value={persp.sheetH} onChange={(e) => persp.setSheetH(e.target.value)} />
          </FloatField>
        </div>
      )}
      {sheet && (
        <>
          <p className="vz-muted vz-small">{t('sheetOrientation', sheet.orientation)}</p>
          <Button variant="ghost" onClick={persp.turnSheet}>
            {t('sheetTurn')}
          </Button>
          <p className="vz-small">{t('sheetScale', sheet.factor.toFixed(4))}</p>
          <p className={`vz-small ${sheet.mismatchPercent < 2 ? 'vz-persp--good' : 'vz-persp--warn'}`}>
            {sheet.mismatchPercent < 2 ? t('sheetMatch', sheet.mismatchPercent.toFixed(1)) : t('sheetMismatch', sheet.mismatchPercent.toFixed(1))}
          </p>
        </>
      )}
    </>
  )
}
