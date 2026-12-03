# Sinhala Text Prep v0.1.0

An offline browser tool for preparing Sinhala and mixed-script plain text.

## Try it

Download the attached `sinhala-text-prep.html`, save it to your computer, and open it in a desktop browser. Choose **Try a sample** or open a UTF-8 `.txt` file, prepare the text, review the preview, and download a clean copy. No installation, account, API key, or server is required.

## Included

- Optional Unicode NFC normalization, space cleanup, and web-link removal.
- Paragraph preservation by default, with an explicit option to flatten line breaks.
- Sinhala vowel-sign and joining-character preservation.
- Before/after preview, character and word counts, and letter-script proportions.
- Copy, TXT export, and a JSON report of settings and counts that excludes text and filenames.
- Local processing, with no analytics or automatic text storage.

## Scope and feedback

Supports UTF-8 plain text up to 2 MiB. This release does not translate, transliterate, correct spelling, anonymize text, or read PDF/Word files. URL removal is a heuristic; review the output before using it.

If you report a problem, include your browser, chosen settings, expected result, and a small synthetic example that demonstrates it. Please do not post private source text.

The source includes 40 passing automated checks, examples, and a validation record. Development was AI-assisted. Released under the MIT License.
