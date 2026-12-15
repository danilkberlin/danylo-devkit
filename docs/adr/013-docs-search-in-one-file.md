# ADR-013: Search the docs with one index file and MiniSearch

- Status: accepted
- Date: 2026-12-15

## Context

The plan for the documentation search named Pagefind. It also asked for a search that works offline once the page has loaded, for results with section headings, and for an index below 500 KB.

Pagefind splits its index and the texts of the results into many files, and loads the ones that fit the query. That makes it a good choice for big sites. Here it has drawbacks:

- A search needs the network, so it doesn't work offline.
- It runs as WebAssembly, which the content security policy would have to allow.
- Which files a browser loads depends on what the user types. We promise that input stays on the device.

All our docs together are 63 KB of MDX.

## Decision

The build writes the text of all sections to one file, `/docs/search-index.json`. The browser loads it once and searches it with MiniSearch 7 (MIT, no dependencies).

Docs pages load the file right away. Other pages load it when the command palette opens.

Fuse.js, which searches the tools, is made for short names. It doesn't rank long texts by how well their words match.

## Consequences

- The search works offline after loading, and no request depends on the query.
- The index is 69 KB, or 20 KB with gzip, for 194 entries. Every docs page loads it, so a test fails above 500 KB, or 150 KB with gzip.
- Look at this again when the docs reach that size.
