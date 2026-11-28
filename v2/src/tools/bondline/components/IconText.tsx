import { Icon, type IconName } from '../../../ui/Icon'

/** Quita lo que va antes de la primera letra o cifra: el emoji o símbolo con que el original abre sus títulos. */
export const stripLead = (text: string): string => text.replace(/^[^\p{L}\p{N}]+/u, '')

/** Título del original con su icono de dos tintas en lugar del emoji; el texto no cambia. */
export function IconText({ icon, text }: { icon: IconName; text: string }) {
  return (
    <>
      <Icon name={icon} inline />
      {stripLead(text)}
    </>
  )
}
