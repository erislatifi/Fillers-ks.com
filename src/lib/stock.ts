import type { CollectionAfterChangeHook } from 'payload'

type Item = { product?: unknown; quantity?: number | null }
const idOf = (v: unknown) => (v && typeof v === 'object' && 'id' in v ? Number((v as { id: unknown }).id) : typeof v === 'number' ? v : null)

/**
 * Orders → product stock. A new order takes its quantities out of stock; cancelling it puts
 * them back (and un-cancelling takes them out again). Only for products whose quantity is
 * tracked (Produktet → Çmimi dhe stoku → Sasia në stok); the product hook then updates the
 * status (Pak në stok / Pa stok). Stock never goes below 0.
 */
export const syncStockWithOrder: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  const wasCancelled = operation === 'update' && previousDoc?.status === 'cancelled'
  const isCancelled = doc.status === 'cancelled'
  let direction = 0
  if (operation === 'create' && !isCancelled) direction = -1
  else if (operation === 'update' && !wasCancelled && isCancelled) direction = 1
  else if (operation === 'update' && wasCancelled && !isCancelled) direction = -1
  if (!direction) return doc

  const totals = new Map<number, number>()
  for (const item of (doc.items ?? []) as Item[]) {
    const id = idOf(item.product)
    if (id && item.quantity) totals.set(id, (totals.get(id) ?? 0) + item.quantity)
  }
  for (const [id, quantity] of totals) {
    try {
      const product = await req.payload.findByID({ collection: 'products', id, depth: 0, req })
      if (typeof product.stockQuantity !== 'number') continue
      await req.payload.update({
        collection: 'products',
        id,
        data: { stockQuantity: Math.max(0, product.stockQuantity + direction * quantity) },
        req,
      })
    } catch (err) {
      // A deleted product must not block the order.
      req.payload.logger.warn(`stock update skipped for product ${id}: ${String(err)}`)
    }
  }
  return doc
}
