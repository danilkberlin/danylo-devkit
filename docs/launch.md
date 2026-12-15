# Launch checklist

For version 1.0. Tick a box when it is done, and add the date and links under [Results](#results) after the launch. Replace `<site>` with the public address.

## Before the launch

These block it: without them there is nothing to show, or the site isn't allowed to be public.

- [ ] The site has a public address, and `NEXT_PUBLIC_SITE_URL` is set for the production build (DK-050)
- [ ] The legal pages are online (DK-060)
- [ ] Lighthouse is at least 90 for tools and 95 for the home page (DK-051)
- [ ] The [QA pass](qa.md) is done, also the checks for a person, and no P1 or P2 is open (DK-063)
- [ ] All checks on `main` are green, also E2E
- [ ] Version 1.0.0 is released, see [Releasing](releasing.md)

## Texts and pictures

- [x] Texts of the home page, "About" and the README reviewed, see [below](#review-of-the-texts)
- [x] The home page features six tools on purpose, not the first six of the alphabet
- [x] Screenshots of the home page show the current tools
- [x] Picture for links to the repository: [`docs/social-preview.png`](social-preview.png)
- [ ] Short screen recording for Product Hunt and LinkedIn: paste broken JSON, jump to the error, fix it
- [ ] Link previews checked on the public address, for the home page and one tool

## GitHub

For somebody with admin rights:

- [ ] **Settings → General → Social preview**: upload `docs/social-preview.png`
- [ ] Description, address and topics:

  ```sh
  gh repo edit danilkberlin/danylo-devkit \
    --description "Privacy-first developer tools that run in your browser: JSON, JWT, SQL, cron, .env, UUID, hashes, Base64, URLs and timestamps. Your input never leaves your device." \
    --homepage "<site>" \
    --add-topic cron --add-topic dotenv --add-topic zod --add-topic devtools
  ```

- [ ] A few issues labelled `good first issue`, so that visitors can help
- [ ] Private vulnerability reporting is on, because [SECURITY.md](../SECURITY.md) links to it

## On the day

- [ ] Open every tool once on the public address, also on a phone
- [ ] Post on Hacker News first, on a weekday when you have the next hours free to answer
- [ ] Post on Reddit, LinkedIn and Product Hunt on other days, so that you can answer everywhere
- [ ] Turn reports into issues, and fix what breaks a tool the same day

Read the current rules of each site before posting. Don't ask anybody for votes: the sites punish that. Say that you are the author.

## Posts

Write the final version in your own words. Every statement here is true for the repository today: check the number of tools again before posting.

### Show HN

Title: `Show HN: Danylo DevKit – Developer tools that never send your input anywhere`

Address: `<site>`. Hacker News expects plain, personal text, so this is a list of points for the first comment and not a finished one:

- Why you made it: people paste tokens, logs and `.env` files into websites and can't see what happens with them.
- What it is: 12 tools, e.g. JSON Formatter, JWT Debugger, SQL Formatter and Cron Expression Parser. Static pages, no account, MIT license.
- How you prove the privacy: a Playwright test uses every tool with a marker as input and fails when the marker appears in a request, also encoded as Base64 or hex.
- A detail that is interesting to build: JSON to Types has its own type inference, because `quicktype-core` would have added 143 to 306 KB (gzip) to the page. Link [ADR-012](adr/012-own-type-inference.md).
- What it can't do: all tools are beta, and the site is only in English.
- A question: which tool do they still paste private data into?

### Reddit

For a subreddit that allows own projects, such as r/webdev on its day for them. Title: `I built developer tools that don't send what you paste to a server`

> I often need to format JSON, look into a JWT or compare two .env files, and I don't like pasting those into a random website. So I made a set of 12 tools that do everything in the browser.
>
> - No account. The input never leaves the page, and a test in CI checks that for every tool
> - Errors say what is wrong, where, and how to fix it
> - Environment Diff finds missing variables without showing the values
> - Open source (MIT)
>
> Site: `<site>`
> Code: https://github.com/danilkberlin/danylo-devkit
>
> I'm the author. All tools are still beta, so I'm happy about bug reports, and about ideas for the next tool.

### LinkedIn

> How often do you paste a token or a config file into an online tool without knowing where it goes?
>
> I built Danylo DevKit: 12 free developer tools that work completely in your browser. JSON, JWT, SQL, cron, .env files, hashes and more.
>
> Privacy is not only a promise here. An automated test uses every tool and fails when the input shows up in a network request.
>
> It is open source, and I'd like to hear which tool you are missing.
>
> `<site>`

Add the screen recording. Posts with a picture or video are easier to understand.

### Product Hunt

| Field       | Text                                                                                                                                                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name        | Danylo DevKit                                                                                                                                                                                                          |
| Tagline     | Private developer tools that run in your browser                                                                                                                                                                       |
| Description | Format JSON, debug JWTs, compare .env files, read cron expressions and more. 12 free tools that work in your browser: no account, no upload. Open source, and an automated test checks that your input stays with you. |
| Topics      | Developer Tools, Open Source, Privacy                                                                                                                                                                                  |
| Pictures    | The screenshots in `docs/screenshots/` as PNG, and the screen recording                                                                                                                                                |

First comment: use the points for Hacker News, and say what you plan next.

## Review of the texts

| Text                                            | Result                                                                                                                                              |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Everything you need to build better backends." | Open. It promises more than 12 tools can keep, and critical readers will say so. Alternative: "Developer tools that keep your data on your device." |
| "What you paste stays with you."                | Good: short, and the privacy test proves it                                                                                                         |
| "Tools run in your browser whenever possible."  | Fine. It stays true when tools with a server arrive, and the badge shows the difference                                                             |
| Button "Open file"                              | Good. It was called "Upload", which sounded like sending the file                                                                                   |
| "Beta" on every tool                            | Open. Decide which tools are stable for 1.0, after DK-063                                                                                           |

## Results

Fill this in after the launch: dates, links to the posts, what people reported and what came of it.
