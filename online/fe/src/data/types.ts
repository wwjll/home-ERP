export type Role = 'superAdmin' | 'admin' | 'partner'
export type Actor = { id: string; username: string; alias: string; role: Role; operator?: { id: string; username: string; alias: string; role: Role }; warehouseId: string | null; warehouseIds: string[]; language?: 'en' | 'zh' | null; theme?: 'system' | 'light' | 'dark' | null; capabilities?: string[]; passwordMin?: number; canImport?: boolean }
export type Warehouse = { id: string; name: string; location: string; city?: string; region?: string; country?: string; partnerId?: string; street1?: string; street2?: string; postalCode?: string }
export type Product = { id: string; code: string; category?: string; categoryZh?: string; createdAt?: number }
export type InventoryRow = { warehouseId: string; warehouse: string; productId: string; code: string; category?: string; categoryZh?: string; onHand: number; pending: number; available: number; boxed: number; disposed: number }
export type StockLine = { id: string; warehouseId: string; warehouse: string; productId: string; code: string; category?: string; categoryZh?: string; receiptId?: string | null; recordId?: string | null; record?: string | null; quantity: number; status: 'pending' | 'available' | 'boxed' | 'disposed'; settled: boolean; notes: string; createdAt: number; dueDate: number | null }
export type RecordKind = 'outboundOrder' | 'task' | 'request'
export type BoxItem = { productId: string; quantity: number }
export type PackedBox = { items: BoxItem[]; sizeCm?: string; weightKg?: number; label?: string; id?: string; status?: string; restoreBlocked?: string }
export type ShipmentBatch = { id: string; date?: string; dueDates?: number[]; inboundNumber?: string; state: string; createdAt?: number; boxes: Array<PackedBox & { id: string; status: string }> }
export type RecordRow = {
  id: string; kind: RecordKind; warehouseId: string; ownerId: string; title: string; notes?: string; state: string; reason?: string | null
  details: Record<string, any>; createdAt: number; updatedAt: number; imported?: boolean; actions?: string[]
  stock?: StockLine[]; stockEditable?: boolean; history?: Array<{ id: string; time: number; actorName?: string; onBehalfOfName?: string; action: string; payload: Record<string, unknown> }>
}
export type OrderFieldDefinition = { id: string; name: string; nameZh: string; warehouseId?: string | null; visibility: 'admin' | 'view' }
export type OrderFieldValue = { fieldId: string; recordId: string; value: string }
export type OrderFieldsResponse = { definitions: OrderFieldDefinition[]; values: OrderFieldValue[] }
export type Person = { id: string; alias: string; username: string; role: Role; active: boolean; email?: string | null; warehouses: Warehouse[] }
export type FileRow = { id: string; name: string; size: number; state: string; category: string; entity: string; rec: string; uploadedAt: number; contentType?: string; canDelete?: boolean; url?: string }
export type BackupRow = { id?: string; name: string; time?: number; createdAt?: number; size?: number; status?: string }
export type AuditRow = { id: string; actor?: string; onBehalfOf?: string | null; channel?: string; action?: string; entity?: string; entityId?: string; recordId?: string; time?: number; at?: number; createdAt?: number; details?: unknown }
export type DatabaseResponse = { columns: string[]; rows: Array<Record<string, unknown>>; total?: number; page?: number; pageSize?: number; tables?: string[]; table?: string }
