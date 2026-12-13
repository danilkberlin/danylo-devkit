/** Two answers of the same API. Shows every kind of change. */
export const SAMPLE = {
  left: `{
  "order": 1042,
  "status": "pending",
  "total": 49.90,
  "customer": { "id": 7, "email": "ann@example.com" },
  "items": [
    { "id": "KB-01", "name": "Keyboard", "qty": 1 },
    { "id": "CB-07", "name": "USB-C cable", "qty": 2 },
    { "id": "MS-03", "name": "Mouse", "qty": 1 }
  ],
  "coupon": "WELCOME",
  "updatedAt": "2026-12-01T09:00:00Z"
}`,
  right: `{
  "order": "1042",
  "status": "paid",
  "total": 49.9,
  "customer": { "email": "ann@example.com", "id": 7, "phone": null },
  "items": [
    { "id": "MS-03", "name": "Mouse", "qty": 1 },
    { "id": "KB-01", "name": "Keyboard", "qty": 1 },
    { "id": "CB-07", "name": "USB-C cable", "qty": 3 }
  ],
  "updatedAt": "2026-12-02T14:30:00Z"
}`,
};
