# Public notebook preview

The [DayPage notebook](https://getyak.github.io/daypage/) previews the local iOS edition in Chinese and English. The static site is isolated from the legacy web client and its account backend. Serve `docs/showcase/` as a directory, including at a subpath. The English entry uses `?lang=en`.

Only adapted, public examples and artwork belong here. No credentials, original notes, analytics or remote fonts. Drafts live in the current document. The download buttons create plaintext Markdown or a 1080 × 1440 PNG postcard in the browser. A postcard that cannot fit must show an error and offer the full Markdown alternative. There is no import into a user's Vault.

The gallery uses resized public iPhone screenshots from DayPage 0.5.6 (diary, sidebar, archive). The screen labels should stay accurate when the store listing changes. The icon license travels with the sprite under `media/`. Refresh the static reading pages with `python3 docs/operations/showcase-legal.py` after editing the iOS privacy or support documents or the existing marketing terms under `web/src/app/(marketing)`. Run the same command with `--check` to verify them.

Search is limited to the translated examples and their ISO dates. Try a phrase in the body of a sample, check the highlighted excerpt and return to the results. Highlighting must leave the Markdown and postcard text intact. A draft remains separate. Clearing text can be undone until the next edit. With text to keep or restore, links to other documents open in a separate tab so the draft stays on this page. Leaving or reloading the page can still discard it.

Test both languages. On a 390 × 844 viewport, verify that the whole navigation row fits before scrolling. During a page turn, the paper must stay opaque and pivot within the notebook. Rapid theme changes should preserve text contrast and accept successive taps while the stars appear. Reduced motion should switch immediately.

Serve locally with `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs/showcase`. With Playwright on the Node module path, run `node docs/operations/showcase-test.cjs http://127.0.0.1:8000/`. Set `SHOWCASE_CHANNEL=chrome` for installed Chrome and optionally point `SHOWCASE_OUTPUT` to an existing evidence directory outside the repository.

Before publication, test the site at mobile and desktop widths with and without reduced motion. Cycle the three notes both ways, switch language mid-draft, return to the examples and reopen the draft. Check that an empty draft cannot download, that the downloaded text matches the input and that a reload starts fresh. Check keyboard focus and inspect the mobile and desktop layout. Validate the App Store ID and the iOS privacy and support links.

Also verify horizontal swipe and vertical scrolling, arrow keys, fast repeated turns, the three app screens, day and night contrast, dialog focus and Escape. Try a short and an oversized postcard. After loading the site, disable the network and save an image. The postcard should reuse the displayed coastal art. If the art failed to load, a simple sunset drawn in the browser should still be downloadable. Check for requests carrying draft content.

Switch the postcard between Sunset and Starlight after going offline. The page theme sets the initial palette only. Saving must use the current preview. Switch languages on support, privacy and terms and check both the tab title and the HTML language. CSS `:has()` keeps the selected translation readable without JavaScript. When leaving a draft, a local fragment carries a reminder back to the new home tab. No text is transferred. Check that returning to the original tab still shows the draft.

The publication branch is `gh-pages`. Publish only the contents of `docs/showcase` from a reviewed main commit. Verify the public URL, the files against that commit and the language and download interactions. To roll back, publish the last verified tree in a new commit.
