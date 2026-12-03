# Changelog

## 0.1.0 — 2026-12-03

First downloadable release of Sinhala Text Prep.

### Included

- Standalone offline browser app with no runtime dependencies.
- Pasted text, drag-and-drop, and UTF-8 `.txt` input up to 2 MiB.
- Original and prepared text shown together.
- Optional NFC normalization, space cleanup, link removal, and selected
  invisible-space removal; line breaks preserved by default.
- Preservation of Sinhala vowel signs and U+200D/U+200C joining characters.
- Cleaned text downloads and JSON reports without text or filenames.
- Script proportions, clearly distinguished from language identification.
- Synthetic examples and automated behavior checks.

### Scope

URL matching is a conservative heuristic. Review Unicode links and ambiguous
boundaries. Translation, transliteration, spelling correction, sentiment
analysis, bulk processing, and payment features are outside this release.
