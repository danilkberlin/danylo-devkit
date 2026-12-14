/** Has optional and nullable properties, and two types that would share a name. */
export const SAMPLE = `{
  "id": 1042,
  "status": "paid",
  "total": 49.9,
  "coupon": null,
  "billing": { "address": { "street": "Main St 1", "city": "Berlin" } },
  "shipping": { "address": { "city": "Hamburg", "pickup-point": 12 } },
  "items": [
    { "sku": "KB-01", "name": "Keyboard", "qty": 1, "tags": ["new"] },
    { "sku": "CB-07", "name": "USB-C cable", "qty": 2, "tags": [], "discount": 0.1 },
    { "sku": "MS-03", "name": null, "qty": 1, "tags": [] }
  ]
}`;
