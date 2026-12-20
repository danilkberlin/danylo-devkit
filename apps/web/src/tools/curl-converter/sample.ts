/** As Chrome copies it, with a JSON body, a cookie and an option that only changes curl's output. */
export const SAMPLE = `curl 'https://api.example.com/v1/orders?notify=true' \\
  -H 'accept: application/json' \\
  -H 'authorization: Bearer eyJhbGciOiJIUzI1NiJ9.e30.sample' \\
  -b 'session=4f2a9c' \\
  -H 'content-type: application/json' \\
  --data-raw '{"product":"coffee","quantity":2,"gift":false}' \\
  --compressed \\
  --silent`;
