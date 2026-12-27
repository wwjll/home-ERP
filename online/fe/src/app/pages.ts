import type { Actor, Person } from '../data/types'
import type { View } from '../components/Layout'
import { api } from '../data/api-client'
import { T } from '../i18n/preferences'
import { actablePartners, actingPage, allowed, can } from '../shared/fields.js'
import { overview, disposeOverview } from '../modules/overview/view.js'
import { settlements, statistics } from '../modules/settlements/view'
import { inventory } from '../modules/inventory/view.js'
import { catalog } from '../modules/catalog/view.js'
import { people } from '../modules/people/view.js'
import { files } from '../modules/files/view.js'
import { audit } from '../modules/audit/view.js'
import { database, disposeDatabase } from '../modules/dbview/view.js'
import { settings } from '../modules/settings/view.js'
import { recordList } from '../modules/records/list.js'
import { recordDetail } from '../modules/records/detail.js'

type Load = (actor: Actor, value?: string) => Promise<View>
const screens: Record<string, Load> = { overview, inventory, settlements, statistics, catalog, people, files, audit, database, settings }
export function disposePage() {
  disposeOverview()
  disposeDatabase()
}
export async function loadScreen(actor: Actor, active: string, id?: string, batchId?: string) {
  if (!allowed(actor, active)) throw new Error(T('页面不可用', 'Page not available'))
  const loading = active === 'orders'
    ? id && !id.includes('=') ? recordDetail(actor, id, batchId) : recordList(actor, id)
    : screens[active](actor, id)
  const acting = can(actor, 'actAs') && actingPage(active)
  const [view, partners] = await Promise.all([
    loading, acting ? api<Person[]>('/people').then(actablePartners) : undefined,
  ])
  return { actor, active, view, partners }
}
