/** A response with a mix of good and weak headers, so that every kind of result shows. */
export const SAMPLE = `HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: public, max-age=600
etag: "33a64df551425fcc55e4d42a148795d9f25f89d4"
strict-transport-security: max-age=31536000
content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.example.com; img-src * data:
x-content-type-options: nosniff
x-frame-options: SAMEORIGIN
referrer-policy: strict-origin-when-cross-origin
access-control-allow-origin: https://app.example.com
set-cookie: session=4f2a9c; Path=/; Secure; HttpOnly; SameSite=Lax
server: nginx/1.25.3
x-powered-by: Express
vary: Accept-Encoding`;
