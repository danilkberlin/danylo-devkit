# Security Policy

Danylo DevKit is privacy-first: client-side tools process input entirely in the browser and never send it to a server. Security issues are taken seriously, especially anything that could leak user input.

## Supported versions

Only the latest release deployed from the `main` branch is supported. Fixes are not backported.

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report privately through GitHub's [private vulnerability reporting](https://github.com/danilkberlin/danylo-devkit/security/advisories/new). Include:

- the affected tool or page (URL) and, if relevant, the commit or release;
- steps to reproduce or a proof of concept;
- the impact you expect (for example, which data could be exposed).

## What to expect

This is a single-maintainer project, so timelines are best effort:

| Step                                   | Target                                     |
| -------------------------------------- | ------------------------------------------ |
| Acknowledgement                        | within 7 days                              |
| Initial assessment                     | within 14 days                             |
| Fix or mitigation for confirmed issues | depends on severity; critical issues first |

You will be kept informed while the issue is being fixed. Once a fix is released, the advisory is published and you are credited, unless you prefer to stay anonymous.

## Scope

In scope:

- any client-side tool sending user input off the device (network requests, telemetry, third-party scripts);
- XSS, CSP bypasses and other injection issues in the web app;
- server-side features (Webhook Inspector, server-side fetches): SSRF, access to other users' endpoints or payloads, rate-limit bypasses;
- vulnerable dependencies that are actually exploitable in this project.

Out of scope:

- findings that require a compromised device or browser extension;
- missing best-practice headers without a demonstrable impact;
- volumetric denial of service;
- reports produced by automated scanners without a working proof of concept.

Please test only against your own data and endpoints, and give us a reasonable amount of time to fix an issue before disclosing it.
