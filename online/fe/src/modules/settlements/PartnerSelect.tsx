import { T } from '../../i18n/preferences'

type Props = { partners: { id: string; alias: string }[]; partnerId?: string; placeholder?: string }

export function PartnerSelect({ partners, partnerId, placeholder }: Props) {
  return <select name="partner" className="input" aria-label={T('合作伙伴', 'Partner')} defaultValue={partnerId ?? ''}>
    <option value="">{placeholder ?? T('全部合作伙伴', 'All partners')}</option>
    {partners.map(partner => <option key={partner.id} value={partner.id}>{partner.alias}</option>)}
  </select>
}
