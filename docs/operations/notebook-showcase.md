# Public notebook preview

The [DayPage notebook](https://getyak.github.io/daypage/) previews the local iOS edition in Chinese and English. The static site is isolated from the legacy web client and its account backend. Serve `docs/showcase/` as a directory, including at a subpath. The English entry uses `?lang=en`.

Only adapted, public examples and artwork belong here. No credentials, original notes, analytics or remote fonts. Drafts live in the current document. The download button creates a plaintext Markdown file in the browser. There is no import into a user's Vault.

Before publication, test the site at mobile and desktop widths with and without reduced motion. Cycle the three notes both ways, switch language mid-draft, return to the examples and reopen the draft. Check that an empty draft cannot download, that the downloaded text matches the input and that a reload starts fresh. Check keyboard focus and inspect the mobile and desktop layout. Validate the App Store ID and the iOS privacy and support links.

The publication branch is `gh-pages`. Publish only the contents of `docs/showcase` from a reviewed main commit. Verify the public URL, the files against that commit and the language and download interactions. To roll back, publish the last verified tree in a new commit.
