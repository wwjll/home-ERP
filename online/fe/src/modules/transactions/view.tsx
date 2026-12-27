import { memo } from 'react'
import { api, type ApiError } from '../../data/api-client'
import { T } from '../../i18n/preferences'
import { Markup } from '../../shared/Markup'
import { opening } from '../settlements/sections'
import { paymentForm } from './forms'
import { TransactionHistory, type Entry, type Payment } from './History'
import type { Account } from './money'

export type Transactions = {
  partners: { id: string; alias: string }[]
  account: Account | null
  payments: Payment[]
  entries: Entry[]
}

export async function transactions(partnerId?: string) {
  const path = '/transactions' + (partnerId ? '?partnerId=' + encodeURIComponent(partnerId) : '')
  return api<Transactions>(path).catch((error: ApiError) => {
    if (error.status === 404 && error.message === 'Endpoint not found') return null
    throw error
  })
}

type Props = { data: Transactions | null; isAdmin: boolean; acting: boolean }

export const AccountActivity = memo(function AccountActivity({ data, isAdmin, acting }: Props) {
  if (!data) return <p className="card empty">{T('此服务尚未启用资金流水。', 'Transactions are not enabled on this server yet.')}</p>
  const { account, payments, entries } = data
  if (!account) return <p className="card empty">{T('暂无合作伙伴。', 'No partners yet.')}</p>
  return <div className="cash-page">
    <div className="toolbar cash-scope">
      <b>{account.alias}</b>
      <span className="t-xs c3">{T('全部仓库', 'All warehouses')}{account.currency && ' · ' + account.currency}</span>
    </div>
    {account.currency ? <>
      <Markup html={paymentForm(account)} />
      <TransactionHistory account={account} entries={entries} payments={payments} admin={isAdmin} acting={acting} />
    </> : <div className="card toolbar">
      <span className="grow t-sm">{T('期初余额 0.00 · 无关联产品', 'Opening balance 0.00 · No linked products')}</span>
      {isAdmin ? <a className="btn sm" href={'#settlements/' + new URLSearchParams({ partner: account.partnerId, section: opening.id })}>
        {opening.label()}
      </a> : <span className="c3 t-sm">{T('等待管理员设置币种。', 'Waiting for an admin to set the currency.')}</span>}
    </div>}
  </div>
})
