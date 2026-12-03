# Sinhala Text Prep

**Version 0.1.0 · Offline text preparation for Sinhala and mixed-script content**

Clean spacing, optionally remove web links, preview the result, and export a new text file. Sinhala Text Prep works in your browser without an account, API key, server, or internet connection after download.

This release does not translate, correct spelling, transliterate, or analyze sentiment.

![Sinhala Text Prep showing cleanup options and a before-and-after text preview](docs/Screenshot1.png)
![Sinhala Text Prep showing cleanup options and a before-and-after text preview](docs/Screenshot2.png)

## Download

[Download Sinhala Text Prep v0.1.0] (https://github.com/pubudini-rathnayake/sinhala-text-prep/releases/download/v0.1.0/sinhala-text-prep.html))

Save the HTML file to your computer and open it in a desktop browser.
No installation, account, or API key is required.

## Open the app

1. Download `sinhala-text-prep.html` and save it to your computer.
2. Double-click the file to open it in a desktop browser.
3. Paste text, select **Open .txt**, or choose **Try a sample**.
4. Choose the cleanup settings and select **Prepare text**.
5. Compare both versions, then select **Copy text** or **Download .txt**. **Download report** exports the summary as JSON.

If your browser displays HTML source, save the file and open the saved copy with your browser.

If you downloaded the source ZIP, the ready-to-open app is in `dist/sinhala-text-prep.html`. No build step is needed to try that file.

## What it does

| Setting | Default | Behavior |
| --- | --- | --- |
| Normalize Unicode | On | Uses NFC normalization for canonically equivalent Unicode sequences. |
| Tidy extra spaces | On | Reduces runs of horizontal whitespace and trims whitespace at line edges. |
| Keep line breaks | On | Preserves line and paragraph breaks. |
| Remove web links | On | Removes recognized `http://`, `https://`, and `www.` links before tidying spaces. |
| Remove zero-width spaces | Off | Removes U+200B zero-width space and U+FEFF when explicitly selected. |

**Sinhala joining characters U+200D and U+200C are preserved.** Sinhala vowel signs are not stripped. Optional invisible-space removal is deliberately limited to the two characters listed above.

Windows and older Mac line endings always become LF. Turning off **Keep line breaks** replaces breaks with spaces.

URL removal is a conservative heuristic for conventional ASCII links. Unicode domains, paths, and links without clear separation need review; ambiguous links may remain unchanged. Add a space between a link and surrounding prose when needed. Review changes and disable settings that remove wanted information.

Inputs are limited to **2 MiB (2,097,152 bytes)** of UTF-8 text. Files must be UTF-8 `.txt` files; PDF, Word, and legacy-encoded text are outside this release's scope.

## Understand the preview and counts

- The original input remains available for comparison. Export creates a separate file; it does not overwrite the source file.
- Character counts use Unicode code points, which can differ from visible Sinhala characters. NFC can change counts without changing visible text.
- Word counts are whitespace-separated units, not linguistic tokenization.
- Script proportions count letters, excluding combining marks and digits. Latin-script text is **not automatically identified as English**.
- The JSON report contains cleanup settings and summary counts. It excludes original text, cleaned text, and the source filename.

## Privacy and troubleshooting

The app processes text in browser memory. It contains no analytics, remote fonts, network requests, or automatic text storage. Closing or reloading the page clears its working text. Your browser, operating system, extensions, clipboard, and downloaded files remain outside the app's control.

If copying is blocked, use your copy shortcut on the selected preview. For rejected files, check UTF-8 encoding and size. Retain your original until satisfied.

This is **not an anonymization or secret-removal tool**. Removing URLs does not remove names, credentials, or other sensitive information.

## Examples

The `samples/` folder contains invented text for practice:

- `sinhala-spacing-and-links.txt`: Sinhala text, extra spaces, paragraph breaks, and an example link.
- `mixed-research-notes.txt`: Sinhala/English notes with tabs and two example links.
- `unicode-joining-characters.txt`: a few Sinhala words containing joining characters, plus an optional invisible-space example.

These are synthetic fixtures, not real survey responses or a validated language dataset.

## Develop and build

The app uses plain HTML, CSS, and JavaScript with no third-party runtime dependencies. Node.js LTS is needed only to develop or rebuild it.

```bash
node --test tests/*.test.js
node scripts/build.mjs
```

The build produces `dist/sinhala-text-prep.html` and a preview copy at `dist/index.html`. Tests use Node's built-in runner.

See [VALIDATION.md](VALIDATION.md) for the checks performed on this release and [RELEASE_NOTES.md](RELEASE_NOTES.md) for a ready-to-use release description.

| Path | Purpose |
| --- | --- |
| `src/prep-core.js` | Text preparation and statistics |
| `src/app.js` | Browser interactions and exports |
| `src/style.css` | Responsive visual design |
| `src/index.html` | Application layout |
| `tests/` | Automated behavior checks |
| `samples/` | Synthetic example inputs |
| `scripts/build.mjs` | Standalone app build |

## Publish your first free release

Create a repository such as `sinhala-text-prep` under your GitHub account. Upload the **extracted source files and folders**, including this README and the license. A source ZIP alone does not expose the project as browsable source.

After running the tests and checking the app, create a `v0.1.0` GitHub Release and attach `sinhala-text-prep.html`. Include the supported scope, examples, and known limitations in the release notes. GitHub documents this workflow in [About releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases).

Distribution requires no server. Add a screenshot or demonstration if useful. This package does not publish a repository, release, or payment offer automatically.

Before building paid extensions, ask a few relevant users to try a repeated task. Look for successful use without personal assistance and a clear reason someone would pay for additional convenience. No income or market demand is assumed.

## License and development

MIT License, copyright © 2026 Pubudini Rathnayake. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Development was AI-assisted. Review the code, examples, and release checks for your intended workflow. This app builds on lessons from [sinhala-nlp-utils](https://github.com/pubudini-rathnayake/sinhala-nlp-utils), with a separately implemented browser engine.
