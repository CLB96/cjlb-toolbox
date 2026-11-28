import { GlassPanel } from '../../../ui/GlassPanel'
import { Icon, type IconName } from '../../../ui/Icon'
import { useBondlineT, type BondlineKey } from '../i18n'
import type { KpiTexts } from '../logic/stats'

interface StatDef {
  id: string
  field: Exclude<keyof KpiTexts, 'activated'>
  chip?: string
  icon?: IconName
  tone: 'blue' | 'purple' | 'cyan' | 'red' | 'green'
  label: BondlineKey
}

/** #statsBar del original (inventario §4A): orden, chips y colores de chip. */
const STATS: StatDef[] = [
  { id: 'tc', field: 'tc', chip: 'TC', tone: 'blue', label: 'statThermocouples' },
  { id: 'duration', field: 'duration', icon: 'timer', tone: 'purple', label: 'statDuration' },
  { id: 'min', field: 'min', icon: 'down', tone: 'cyan', label: 'statMinTemp' },
  { id: 'max', field: 'max', icon: 'up', tone: 'red', label: 'statMaxTemp' },
  { id: 'activation', field: 'activation', icon: 'bolt', tone: 'green', label: 'statActivation' },
]

export function Kpis({ kpis }: { kpis: KpiTexts }) {
  const t = useBondlineT()
  return (
    <>
      {STATS.map((s) => {
        const isActivation = s.id === 'activation'
        const tone = isActivation && !kpis.activated ? 'red' : s.tone
        const label = isActivation && !kpis.activated ? 'statNotReached' : s.label
        return (
          <GlassPanel key={s.id} className={`bl-kpi bl-kpi--${s.id}`}>
            <span className={`bl-kchip bl-kchip--${tone}`} aria-hidden="true">
              {s.icon ? <Icon name={s.icon} /> : s.chip}
            </span>
            <span className="bl-kpi__num" data-testid={`kpi-${s.id}`}>
              {kpis[s.field]}
            </span>
            <span className="bl-kpi__label">{t(label)}</span>
          </GlassPanel>
        )
      })}
    </>
  )
}
