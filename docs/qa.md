# QA before version 1.0

What was checked, what was found and what a person still has to check. Version: 0.4.0 with the changes up to 2026-12-15.

Priorities: **P1** a tool is unusable, loses data or leaks input. **P2** a main task fails for some users, or an accessibility rule of WCAG 2.2 AA is broken. **P3** everything else. The launch needs zero P1 and P2.

## Automatic checks

Every tool, with its sample, with wrong input and behind each of its tabs:

| Tool                          | Chromium | Firefox | WebKit | 320–360px | Keyboard | axe |
| ----------------------------- | :------: | :-----: | :----: | :-------: | :------: | :-: |
| Base64 Encoder & Decoder      |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| Cron Expression Parser        |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| Environment Diff              |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| Hash Generator                |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| JSON Diff                     |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| JSON Formatter                |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| JSON to Types                 |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| JWT Debugger                  |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| SQL Formatter                 |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| Timestamp Converter           |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| URL Encoder, Decoder & Parser |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |
| UUID Generator & Inspector    |    ✓     |    ✓    |   ✓    |     ✓     |    ✓     |  ✓  |

- **Browsers**: no crash, no error in the console, the result or a clear error appears. "Remember input" survives a reload, and "Clear local data" deletes it. WebKit is the engine of Safari, but not Safari itself.
- **320–360px**: nothing makes the page scroll sideways. 320px is also what a laptop shows at 400% zoom.
- **Keyboard**: Tab reaches every control and never gets stuck, each one has a name and shows the focus. Checked in Chromium and Firefox.
- **axe**: no violations of any level, in both themes. Checked in Chromium here, and for the serious ones in all browsers in CI.

## Findings

| Priority | Finding                                                                                                                                                                          | Status                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| P2       | All tools: the input and result panes can have the keyboard focus, but didn't show it (WCAG 2.4.7)                                                                               | Fixed                                                                                                  |
| P2       | All pages: the header was 4px too wide at 320px, so the page scrolled sideways (WCAG 1.4.10)                                                                                     | Fixed                                                                                                  |
| P3       | URL Parser: the heading "Query parameters" skipped a level                                                                                                                       | Fixed                                                                                                  |
| P3       | Cron Expression Parser: the highlights seemed to stay behind in WebKit                                                                                                           | No bug. The e2e test expected scrolling that WebKit only does when the cursor moves; the test is fixed |
| P3       | The same button was called "Open file" in Base64 and Hash Generator, but was "Upload" in the JSON tools, SQL Formatter and Environment Diff, where it sounds like sending a file | Fixed: "Open file" everywhere                                                                          |

No P1 or P2 is open from the automatic checks.

## Checks for a person

These need real devices or ears. Do them on the public address before the launch, and write the date and the result into the table. Report what you find as an issue with the label `bug`.

| Check                                                                     | JSON Formatter | JWT Debugger | Environment Diff | Cron Expression Parser | The other tools |
| ------------------------------------------------------------------------- | -------------- | ------------ | ---------------- | ---------------------- | --------------- |
| Safari on macOS: sample, copy, download, open a file                      |                |              |                  |                        |                 |
| Safari on an iPhone: type, paste, switch tabs, rotate                     |                |              |                  |                        |                 |
| Chrome on Android: type, paste, switch tabs, rotate                       |                |              |                  |                        |                 |
| VoiceOver or NVDA: find the input, run the tool, hear the result or error |                |              |                  |                        |                 |

For the screen reader, listen for four things:

1. The editor says its name, e.g. "JSON input", and you can leave it with Tab.
2. After running the tool, "Done" or the error is read without moving there.
3. The link to the position of an error moves the cursor to it.
4. Icon buttons, such as the star, say what they do.

On phones, also check that the keyboard doesn't cover the field you type in, and that tapping a field doesn't zoom the page.
