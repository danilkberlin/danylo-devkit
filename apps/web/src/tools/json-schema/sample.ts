/** Has formats, a property that is sometimes missing, repeated texts and a pair of two types. */
export const SAMPLE = `{
  "orders": [
    { "id": 1042, "status": "paid", "email": "ada@example.com", "total": 49.9, "stop": ["Berlin", 1] },
    { "id": 1043, "status": "open", "email": "alan@example.com", "total": 12, "stop": ["Hamburg", 2] },
    { "id": 1044, "status": "paid", "email": "grace@example.com", "total": 5.5, "stop": ["Munich", 1] },
    { "id": 1045, "status": "open", "email": "linus@example.com", "total": 80, "stop": ["Berlin", 3] },
    { "id": 1046, "status": "paid", "email": "edsger@example.com", "total": 7, "stop": ["Cologne", 1], "coupon": "WINTER" }
  ]
}`;

/** The sample breaks two of its rules: one order is too small, another has a coupon. */
export const SAMPLE_SCHEMA = `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["orders"],
  "properties": {
    "orders": { "type": "array", "items": { "$ref": "#/$defs/order" } }
  },
  "$defs": {
    "order": {
      "type": "object",
      "required": ["id", "status", "email"],
      "additionalProperties": false,
      "properties": {
        "id": { "type": "integer" },
        "status": { "enum": ["open", "paid"] },
        "email": { "type": "string", "format": "email" },
        "total": { "type": "number", "minimum": 7 },
        "stop": { "type": "array" }
      }
    }
  }
}`;
