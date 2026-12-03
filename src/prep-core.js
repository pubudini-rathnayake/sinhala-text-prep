/*
 * Sinhala Text Prep — deterministic, local text preparation.
 * No requests, browser storage, analytics, or third-party dependencies.
 *
 * URL removal is deliberately conservative: conventional ASCII http(s) and
 * www. links are recognized. Sentence punctuation and unmatched closing
 * brackets are retained. Links with a non-ASCII path/query are left unchanged.
 * Non-ASCII text directly after a conventional ASCII host is treated as prose.
 * Unicode domains and ambiguous adjacent text should be reviewed in the
 * before/after preview; this is not a URL validator.
 *
 * Copyright (c) 2026 Pubudini Rathnayake. Released under the MIT License.
 */
(function attachCore(root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SinhalaTextPrepCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function makeCore() {
  "use strict";

  const VERSION = "0.1.0";
  const MAX_INPUT_BYTES = 2 * 1024 * 1024;
  const DEFAULT_OPTIONS = Object.freeze({
    normalizeUnicode: true,
    tidySpaces: true,
    preserveLineBreaks: true,
    removeUrls: true,
    removeZeroWidthSpaces: false,
  });

  const encoder = new TextEncoder();
  const LETTER = /\p{L}/u;
  const SINHALA = /\p{Script=Sinhala}/u;
  const LATIN = /\p{Script=Latin}/u;
  // Deliberately exclude FEFF, ZWSP, ZWJ, ZWNJ and line/paragraph separators.
  const HORIZONTAL_RUN = /[\t\v\f \u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+/gu;
  const HORIZONTAL_EDGES = /^[\t\v\f \u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+|[\t\v\f \u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+$/gu;

  function requireString(text) {
    if (typeof text !== "string") {
      throw new TypeError("Please provide text as a string.");
    }
  }

  function utf8ByteLength(text) {
    requireString(text);
    return encoder.encode(text).byteLength;
  }

  function requireWithinLimit(text) {
    const bytes = utf8ByteLength(text);
    if (bytes > MAX_INPUT_BYTES) {
      throw new RangeError("This text is larger than 2 MiB in UTF-8. Please use a smaller text file or selection.");
    }
    return bytes;
  }

  function getTextStats(text) {
    requireString(text);
    const bytes = requireWithinLimit(text);
    return measureText(text, bytes);
  }

  function measureText(text, bytes = utf8ByteLength(text)) {
    let characters = 0;
    const letters = { sinhala: 0, latin: 0, other: 0, total: 0 };
    for (const character of text) {
      characters += 1;
      if (!LETTER.test(character)) continue;
      letters.total += 1;
      if (SINHALA.test(character)) letters.sinhala += 1;
      else if (LATIN.test(character)) letters.latin += 1;
      else letters.other += 1;
    }
    const percentages = {};
    for (const key of ["sinhala", "latin", "other"]) {
      percentages[key] = letters.total ? Math.round(letters[key] / letters.total * 1000) / 10 : 0;
    }
    const words = (text.match(/\S+/gu) || []).length;
    const lines = text.length ? text.split(/\r\n|[\r\n\u2028\u2029]/u).length : 0;
    return { characters, words, lines, bytes, letters, percentages };
  }

  function readOptions(overrides) {
    if (overrides === undefined) overrides = {};
    if (overrides === null || typeof overrides !== "object" || Array.isArray(overrides)) {
      throw new TypeError("Cleanup options must be an object of true/false settings.");
    }
    const options = {};
    for (const key of Object.keys(DEFAULT_OPTIONS)) {
      const value = Object.prototype.hasOwnProperty.call(overrides, key)
        ? overrides[key]
        : DEFAULT_OPTIONS[key];
      if (typeof value !== "boolean") {
        throw new TypeError("The " + key + " setting must be true or false.");
      }
      options[key] = value;
    }
    return options;
  }

  function previousCodePoint(text, offset) {
    if (offset === 0) return "";
    const previous = text.charCodeAt(offset - 1);
    if (previous >= 0xDC00 && previous <= 0xDFFF && offset > 1) {
      const high = text.charCodeAt(offset - 2);
      if (high >= 0xD800 && high <= 0xDBFF) return text.slice(offset - 2, offset);
    }
    return text[offset - 1];
  }

  function stripTrailingPunctuation(candidate) {
    let parentheses = 0;
    let brackets = 0;
    for (const character of candidate) {
      if (character === "(") parentheses += 1;
      else if (character === ")") parentheses -= 1;
      else if (character === "[") brackets += 1;
      else if (character === "]") brackets -= 1;
    }
    // Linear work even when a valid-size input ends with many brackets.
    let end = candidate.length;
    while (end > 0) {
      const character = candidate[end - 1];
      if (".,!?;:'".includes(character)) end -= 1;
      else if (character === ")" && parentheses < 0) {
        parentheses += 1;
        end -= 1;
      } else if (character === "]" && brackets < 0) {
        brackets += 1;
        end -= 1;
      } else {
        break;
      }
    }
    return candidate.slice(0, end);
  }

  function hasConventionalHost(link) {
    try {
      const url = new URL(/^www\./iu.test(link) ? "https://" + link : link);
      if (url.protocol !== "http:" && url.protocol !== "https:") return false;
      if (/^www\./iu.test(link) && (url.username || url.password)) return false;
      const host = url.hostname;
      if (host === "localhost") return true;
      if (host.startsWith("[") && host.endsWith("]")) return true;
      // A dotted ASCII host avoids deleting partial Unicode hostnames.
      if (!host.includes(".")) return false;
      return host.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/iu.test(label));
    } catch (_) {
      return false;
    }
  }

  function removeAsciiUrls(text, changes) {
    const candidatePattern = /(?:https?:\/\/|www\.)[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]+/giu;
    return text.replace(candidatePattern, (candidate, offset, original) => {
      const previous = previousCodePoint(original, offset);
      // Do not remove www. embedded in an email, hostname, path, or word.
      if (previous && /[\p{L}\p{N}\p{M}_@.\\/-]/u.test(previous)) return candidate;
      const link = stripTrailingPunctuation(candidate);
      if (!link || !hasConventionalHost(link)) return candidate;
      const nextPoint = original.codePointAt(offset + candidate.length);
      const next = nextPoint === undefined ? "" : String.fromCodePoint(nextPoint);
      const authorityStart = /^www\./iu.test(link) ? 0 : link.indexOf("://") + 3;
      const hasResourcePart = /[/?#]/u.test(link.slice(authorityStart));
      if (hasResourcePart && next && next.codePointAt(0) > 127 && !/[\s\p{P}]/u.test(next)) {
        // Do not partly remove a Unicode path/query such as /සිංහල.
        return candidate;
      }
      changes.urlsRemoved += 1;
      return candidate.slice(link.length);
    });
  }

  function tidyHorizontalSpaces(text, changes) {
    // Keep each existing line separator and blank line. Avoid String.trim():
    // it would silently strip FEFF even when invisible-space removal is off.
    const parts = text.split(/([\n\u2028\u2029])/u);
    for (let index = 0; index < parts.length; index += 2) {
      let line = parts[index].replace(HORIZONTAL_RUN, run => {
        if (run !== " ") changes.spaceRunsAdjusted += 1;
        return " ";
      });
      const trimmed = line.replace(HORIZONTAL_EDGES, "");
      if (trimmed !== line) changes.linesTrimmed += 1;
      parts[index] = trimmed;
    }
    return parts.join("");
  }

  function prepareText(input, overrides) {
    requireString(input);
    requireWithinLimit(input);
    const options = readOptions(overrides);
    const before = getTextStats(input);
    const changes = {
      urlsRemoved: 0,
      spaceRunsAdjusted: 0,
      linesTrimmed: 0,
      lineEndingsNormalized: 0,
      zeroWidthSpacesRemoved: 0,
      unicodeNormalized: false,
      lineBreaksReplaced: 0,
    };
    let text = input.replace(/\r\n|\r/gu, () => {
      changes.lineEndingsNormalized += 1;
      return "\n";
    });
    if (options.normalizeUnicode) {
      const normalized = text.normalize("NFC");
      changes.unicodeNormalized = normalized !== text;
      text = normalized;
    }
    if (options.removeZeroWidthSpaces) {
      text = text.replace(/[\u200B\uFEFF]/gu, () => {
        changes.zeroWidthSpacesRemoved += 1;
        return "";
      });
    }
    if (options.removeUrls) text = removeAsciiUrls(text, changes);
    if (!options.preserveLineBreaks) {
      text = text.replace(/[\n\u2028\u2029]/gu, () => {
        changes.lineBreaksReplaced += 1;
        return " ";
      });
    }
    if (options.tidySpaces) text = tidyHorizontalSpaces(text, changes);
    // NFC can expand a valid bounded input (for example, U+0344). The cap is
    // on the input, so transformed output stats must not reject that result.
    return { text, changed: text !== input, options, before, after: measureText(text), changes };
  }

  return Object.freeze({
    VERSION,
    MAX_INPUT_BYTES,
    DEFAULT_OPTIONS,
    prepareText,
    getTextStats,
    utf8ByteLength,
  });
});
