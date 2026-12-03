# Validation — v0.1.0

Checked on 3 December 2026. This records the verification performed for this release; it does not claim comprehensive Sinhala-language correctness or compatibility with every browser.

## Automated checks

Run `node --test tests/*.test.js` from the project directory.

**40 checks passed, 0 failed:** 29 core checks and 11 independent UI/helper checks using Node's built-in test runner. The UI checks use a simulated DOM; the real-browser checks below are separate.

Covered behavior includes Sinhala vowel signs and ZWJ/ZWNJ preservation, optional zero-width-space removal, NFC normalization, paragraph preservation, UTF-8 size limits and decoding, URL punctuation, long URL inputs, script counts, safe export filenames, literal text rendering, stale export prevention, competing file reads, and clipboard fallback and race handling. Reports were checked to exclude source text, prepared text, and filenames.

An independent code review found and resolved three issues: repeated scans of closing URL brackets, an output-size check incorrectly rejecting valid inputs that expand under NFC, and an old clipboard response changing newer UI state.

## Browser checks

The self-contained HTML bundle was exercised in Chrome through a local preview:

- Sample loading, text entry, preparation, preview, and count updates.
- Importing a local UTF-8 Sinhala `.txt` file and preparing it.
- Copying the result and reading back the clipboard.
- Downloading real TXT and JSON files and inspecting their contents.
- Disabling stale exports after text or option changes.
- Keeping or flattening line breaks and resetting settings.
- Opening and closing the quick guide.
- Desktop layout and a 390-pixel-wide embedded viewport; no horizontal overflow in the narrow document, and the preparation/export controls remained usable.

Direct navigation to a `file://` URL was blocked by the testing browser's protocol policy. The downloaded file's direct local launch therefore remains to be checked on the release user's own computer. No policy workaround was attempted. The preview used the same bundled HTML, with all application code and styles embedded and no runtime network dependency.

## Release boundaries

The input limit is 2 MiB of UTF-8 text. URL removal is a heuristic for conventional ASCII links and requires preview. Counts describe Unicode code points, whitespace-separated units, and scripts rather than linguistic tokenization or language detection. This release does not translate, transliterate, correct spelling, anonymize text, or process PDF/Word files.

No network, analytics, text-storage, or remote-font calls are present in the app. Its content security policy blocks network connections. Browser extensions, the operating system, clipboard, and exported files remain outside the app's control.
