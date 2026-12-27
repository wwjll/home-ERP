import { type ColumnDef, type OnChangeFn, type RowSelectionState, getCoreRowModel, getFilteredRowModel,
  getPaginationRowModel, useReactTable } from '@tanstack/react-table'
import type { Product } from '../../data/types'
import { T } from '../../i18n/preferences'
import { categoryChoices, categoryKey, categoryName } from '../../shared/fields.js'

type Props = { products: Product[]; selection: RowSelectionState; change: OnChangeFn<RowSelectionState> }
const columns: ColumnDef<Product>[] = [
  { accessorKey: 'code', filterFn: 'includesString' },
  { id: 'category', accessorFn: product => categoryKey(product), filterFn: 'equalsString' },
]

export function LinkedProducts({ products, selection, change }: Props) {
  const table = useReactTable({
    data: products, columns, getRowId: product => product.id,
    state: { rowSelection: selection }, onRowSelectionChange: change,
    initialState: { pagination: { pageIndex: 0, pageSize: 8 } },
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })
  const code = table.getColumn('code')!
  const category = table.getColumn('category')!
  const choices: [string, string][] = categoryChoices(products)
  const filtered = table.getFilteredRowModel().rows
  const selected = table.getSelectedRowModel().rows
  const checked = filtered.filter(row => row.getIsSelected()).length
  const page = table.getState().pagination.pageIndex + 1
  const pages = table.getPageCount()
  const label = T('关联产品', 'Linked products')
  return <section className="opening-links" aria-label={label}>
    <div className="toolbar">
      <h3 className="grow">{label} <span className="c3 t-xs">{T('选填', 'Optional')}</span></h3>
      <span className="c3 t-xs" role="status">{T(`已选 ${selected.length} 款`, `${selected.length} selected`)}</span>
      {!!selected.length && <button className="btn sm" type="button" onClick={() => change({})}>{T('清空', 'Clear')}</button>}
    </div>
    {selected.length ? <div className="toolbar opening-tags">
      {selected.map(({ original: product, toggleSelected }) => <button className="btn sm" type="button" key={product.id}
        aria-label={T(`移除 ${product.code}`, `Remove ${product.code}`)} onClick={() => toggleSelected(false)}>
        {product.code} <span aria-hidden="true">×</span></button>)}
    </div> : <p className="c3 t-sm">{T('无关联产品', 'No linked products')}</p>}
    {selected.map(row => <input key={row.id} type="hidden" name="productId" value={row.id} />)}
    <div className="opening-filters">
      <input className="input" type="search" aria-label={T('搜索型号', 'Search models')} placeholder={T('搜索型号', 'Search models')}
        value={String(code.getFilterValue() ?? '')} onChange={event => code.setFilterValue(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }} />
      <select className="input" aria-label={T('产品类型', 'Product category')}
        value={String(category.getFilterValue() ?? '')} onChange={event => category.setFilterValue(event.target.value || undefined)}>
        <option value="">{T('全部产品类型', 'All categories')}</option>
        {choices.map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </select>
    </div>
    <div className="opening-table">
      <table className="tbl" aria-label={label}>
        <thead><tr>
          <th><input type="checkbox" disabled={!filtered.length} aria-label={T('全选筛选结果', 'Select filtered products')}
            checked={!!checked && checked === filtered.length} ref={el => { if (el) el.indeterminate = checked > 0 && checked < filtered.length }}
            onChange={table.getToggleAllRowsSelectedHandler()} /></th>
          <th>{T('产品型号', 'Model')}</th><th>{T('产品类型', 'Category')}</th>
        </tr></thead>
        <tbody>
          {table.getRowModel().rows.map(row => <tr key={row.id} className="tap" data-checked={row.getIsSelected() || undefined}
            onClick={event => { if (!(event.target instanceof HTMLInputElement)) row.toggleSelected() }}>
            <td><input type="checkbox" checked={row.getIsSelected()} aria-label={row.original.code} onChange={row.getToggleSelectedHandler()} /></td>
            <td>{row.original.code}</td><td>{categoryName(row.original) || T('未分类', 'Uncategorized')}</td>
          </tr>)}
          {!filtered.length && <tr><td colSpan={3} className="c3">{T('没有符合条件的产品', 'No matching products')}</td></tr>}
        </tbody>
      </table>
      {pages > 1 && <div className="toolbar">
        <span className="grow c3 t-xs">{T(`第 ${page} / ${pages} 页`, `Page ${page} of ${pages}`)}</span>
        <button type="button" className="btn sm" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>{T('上一页', 'Previous')}</button>
        <button type="button" className="btn sm" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>{T('下一页', 'Next')}</button>
      </div>}
    </div>
  </section>
}
