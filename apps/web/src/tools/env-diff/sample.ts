/** An example file and the one of a developer who didn't keep up. The secrets are made up. */
export const SAMPLE = {
  left: {
    name: ".env.example",
    text: `# Application
APP_ENV=production
APP_URL=https://shop.example.com
PORT=3000

# Database
DATABASE_URL=postgres://shop:change-me@localhost:5432/shop
REDIS_URL=redis://localhost:6379

# Payments
PAYMENT_API_KEY=
PAYMENT_WEBHOOK_SECRET=

MAIL_FROM="Shop <hello@example.com>"
`,
  },
  right: {
    name: ".env",
    text: `APP_ENV=development
export APP_URL='https://shop.example.com'
PORT=3000
PORT=3001

DATABASE_URL=postgres://shop:not-a-real-password@localhost:5432/shop

PAYMENT_API_KEY=not-a-real-key
MAIL_FROM="Shop <hello@example.com>"

DEBUG=true
`,
  },
};
