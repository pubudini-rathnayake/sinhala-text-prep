"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  VERSION, MAX_INPUT_BYTES, DEFAULT_OPTIONS, prepareText, getTextStats, utf8ByteLength,
} = require("../src/prep-core.js");

test("version, immutable defaults, and the browser global are available", () => {
  assert.equal(VERSION, "0.1.0");
  assert.equal(MAX_INPUT_BYTES, 2097152);
  assert.equal(Object.isFrozen(DEFAULT_OPTIONS), true);
  assert.equal(globalThis.SinhalaTextPrepCore.prepareText, prepareText);
});

test("README regression: remove a URL, not merely its punctuation", () => {
  const result = prepareText("ශ්‍රී ලංකාව ලස්සන රටකි! 😊 https://example.com");
  assert.equal(result.text, "ශ්‍රී ලංකාව ලස්සන රටකි! 😊");
  assert.equal(result.changes.urlsRemoved, 1);
  assert.equal(result.changed, true);
});

test("Sinhala joining characters and combining signs survive cleanup", () => {
  const text = "ප්‍රිය ශ්‍රී ලංකාව ද්‍ධ ද‍්ධ කි කී කු කූ කෙ කේ කෞ කෝ";
  assert.equal(prepareText(text).text, text.normalize("NFC"));
  const firstOrder = "\u0DAF\u0DCA\u200D\u0DB0";
  const secondOrder = "\u0DAF\u200D\u0DCA\u0DB0";
  assert.equal(prepareText(firstOrder).text, firstOrder);
  assert.equal(prepareText(secondOrder).text, secondOrder);
});

test("ZWJ/ZWNJ and emoji joiners are preserved even with invisible-space cleanup", () => {
  const text = "ප්‍රිය ක\u200Cම 👩‍💻 👨‍👩‍👧‍👦";
  assert.equal(prepareText(text, { removeZeroWidthSpaces: true }).text, text);
});

test("optional invisible-space removal is limited to ZWSP and FEFF", () => {
  const text = "\uFEFFඅ\u200Bබ\u200Cක\u200Dද\uFEFF";
  assert.equal(prepareText(text).text, text);
  const result = prepareText(text, { removeZeroWidthSpaces: true });
  assert.equal(result.text, "අබ\u200Cක\u200Dද");
  assert.equal(result.changes.zeroWidthSpacesRemoved, 3);
});

test("NFC normalizes equivalent text and can be disabled", () => {
  const text = "Cafe\u0301";
  assert.equal(prepareText(text).text, "Café");
  assert.equal(prepareText(text).changes.unicodeNormalized, true);
  assert.equal(prepareText(text, { normalizeUnicode: false }).text, text);
});

test("spacing cleanup preserves paragraphs, blank lines, and line boundaries", () => {
  const result = prepareText("  පළමු   පේළිය  \n\n දෙවන\tපේළිය \n");
  assert.equal(result.text, "පළමු පේළිය\n\nදෙවන පේළිය\n");
  assert.equal(result.after.lines, 4);
  assert.equal(result.changes.spaceRunsAdjusted, 4);
  assert.equal(result.changes.linesTrimmed, 2);
});

test("line flattening is explicit and tracks every replaced separator", () => {
  const result = prepareText("a\n\nb\u2028c\u2029d", { preserveLineBreaks: false });
  assert.equal(result.text, "a b c d");
  assert.equal(result.changes.lineBreaksReplaced, 4);
});

test("CRLF and CR standardize to LF and count logical sequences", () => {
  const result = prepareText("a\r\nb\rc\n");
  assert.equal(result.text, "a\nb\nc\n");
  assert.equal(result.changes.lineEndingsNormalized, 2);
  assert.equal(result.before.lines, 4);
  assert.equal(result.after.lines, 4);
});

test("turning off optional cleanup preserves text except documented line-ending conversion", () => {
  const text = " \uFEFFCafe\u0301  https://example.com\r\n\tඅ\u200Bබ ";
  const result = prepareText(text, {
    normalizeUnicode: false, tidySpaces: false, preserveLineBreaks: true,
    removeUrls: false, removeZeroWidthSpaces: false,
  });
  assert.equal(result.text, text.replace("\r\n", "\n"));
  assert.equal(result.changes.urlsRemoved, 0);
  assert.equal(result.changes.zeroWidthSpacesRemoved, 0);
});

test("URL removal retains surrounding sentence punctuation", () => {
  const result = prepareText("See https://example.com, then www.example.org! (https://example.net).", { tidySpaces: false });
  assert.equal(result.text, "See , then ! ().");
  assert.equal(result.changes.urlsRemoved, 3);
});

test("balanced parentheses within URLs are removed but outer closing brackets remain", () => {
  const result = prepareText("(https://example.com/Foo_(bar)) [https://example.net]", { tidySpaces: false });
  assert.equal(result.text, "() []");
  assert.equal(result.changes.urlsRemoved, 2);
});

test("long unmatched URL brackets are handled without repeated full rescans", () => {
  const punctuation = ")]".repeat(50000);
  const result = prepareText("https://example.com/path" + punctuation);
  assert.equal(result.text, punctuation);
  assert.equal(result.changes.urlsRemoved, 1);
});

test("HTTP query strings, uppercase prefixes, localhost and IPv6 links are recognized", () => {
  const result = prepareText("HTTPS://EXAMPLE.COM/a?x=1&y=2#part www.example.org/a HTTP://localhost:8000/x https://[::1]/a");
  assert.equal(result.text, "");
  assert.equal(result.changes.urlsRemoved, 4);
});

test("URL removal stops before attached Sinhala text", () => {
  const result = prepareText("https://example.comලස්සන https://example.org.ප්‍රිය");
  assert.equal(result.text, "ලස්සන .ප්‍රිය");
  assert.equal(result.changes.urlsRemoved, 2);
});

test("URL-like substrings inside words and email addresses stay unchanged", () => {
  const text = "person@www.example.com myhttps://example.com foo.www.example.com path/www.example.com x_www.example.com C:\\www.example.com person+www.example.com@my.org www.name@example.org";
  assert.equal(prepareText(text).text, text);
  assert.equal(prepareText(text).changes.urlsRemoved, 0);
});

test("Unicode URL paths and queries are left intact instead of partly removed", () => {
  const text = "https://example.com/සිංහල https://example.com/search?q=ශ්‍රී www.example.com/පාඨ https://example.com/asciiසිංහල";
  assert.equal(prepareText(text).text, text);
  assert.equal(prepareText(text).changes.urlsRemoved, 0);
  assert.equal(prepareText("https://example.com/readme”").text, "”");
});

test("malformed and partial Unicode-domain URL strings are retained", () => {
  const text = "https:// www. http://... https://සිංහල.ලංකා https://exaමple.com";
  assert.equal(prepareText(text).text, text);
  assert.equal(prepareText(text).changes.urlsRemoved, 0);
});

test("URL operation can be disabled without disabling spacing cleanup", () => {
  assert.equal(prepareText("  www.example.com  අ  බ  ", { removeUrls: false }).text, "www.example.com අ බ");
});

test("French is counted as Latin script, not identified as English", () => {
  const stats = getTextStats("Bonjour café");
  assert.equal(stats.letters.latin, 11);
  assert.equal(stats.letters.sinhala, 0);
  assert.equal(stats.percentages.latin, 100);
  assert.equal("language" in stats, false);
});

test("script mix counts letters, excludes marks/digits, and includes other scripts", () => {
  const stats = getTextStats("අaЖ කි 123 😊");
  assert.deepEqual(stats.letters, { sinhala: 2, latin: 1, other: 1, total: 4 });
  assert.deepEqual(stats.percentages, { sinhala: 50, latin: 25, other: 25 });
});

test("character count is code points, word count is whitespace-separated, line count is logical", () => {
  const stats = getTextStats("අ 😊\r\nhello");
  assert.equal(stats.characters, 10);
  assert.equal(stats.words, 3);
  assert.equal(stats.lines, 2);
  assert.equal(stats.bytes, 15);
});

test("empty and whitespace-only inputs are handled without fictional script percentages", () => {
  const result = prepareText("");
  assert.equal(result.changed, false);
  assert.equal(result.before.characters, 0);
  assert.equal(result.before.lines, 0);
  assert.equal(result.before.words, 0);
  assert.deepEqual(result.after.percentages, { sinhala: 0, latin: 0, other: 0 });
  assert.equal(prepareText("   ").text, "");
  assert.equal(prepareText("\n\n").text, "\n\n");
});

test("cleanup is idempotent on representative mixed text", () => {
  const source = " \uFEFFශ්‍රී   ලංකාව\r\n\nප්‍රිය\tCafe\u0301 https://example.com, 👩‍💻 \u200B";
  const options = { removeZeroWidthSpaces: true };
  const first = prepareText(source, options);
  const second = prepareText(first.text, options);
  assert.equal(second.text, first.text);
  assert.equal(second.changed, false);
  assert.equal(second.changes.urlsRemoved, 0);
  assert.equal(second.changes.unicodeNormalized, false);
});

test("an input at the 2 MiB UTF-8 limit is accepted", () => {
  const text = "a".repeat(MAX_INPUT_BYTES);
  assert.equal(utf8ByteLength(text), MAX_INPUT_BYTES);
  assert.equal(prepareText(text).after.bytes, MAX_INPUT_BYTES);
});

test("limits use UTF-8 bytes, including Sinhala and emoji", () => {
  assert.equal(utf8ByteLength("අ"), 3);
  assert.equal(utf8ByteLength("😊"), 4);
  assert.throws(() => prepareText("a".repeat(MAX_INPUT_BYTES + 1)), /larger than 2 MiB/);
  assert.throws(() => prepareText("අ".repeat(Math.floor(MAX_INPUT_BYTES / 3) + 1)), /larger than 2 MiB/);
  assert.throws(() => getTextStats("😊".repeat(MAX_INPUT_BYTES / 4 + 1)), RangeError);
});

test("NFC expansion of an accepted input does not incorrectly trigger the input cap", () => {
  const text = "\u0344".repeat(MAX_INPUT_BYTES / 2);
  assert.equal(utf8ByteLength(text), MAX_INPUT_BYTES);
  const result = prepareText(text);
  assert.equal(result.after.bytes, MAX_INPUT_BYTES * 2);
  assert.equal(result.changes.unicodeNormalized, true);
  assert.equal(result.text, "\u0308\u0301".repeat(MAX_INPUT_BYTES / 2));
});

test("invalid arguments fail clearly and options are not mutated", () => {
  for (const value of [null, undefined, 42, [], {}]) {
    assert.throws(() => prepareText(value), TypeError);
  }
  assert.throws(() => prepareText("text", null), TypeError);
  assert.throws(() => prepareText("text", { removeUrls: "false" }), TypeError);
  const options = { removeUrls: false };
  const result = prepareText("https://example.com", options);
  assert.deepEqual(options, { removeUrls: false });
  assert.equal(result.options.tidySpaces, true);
  assert.equal(DEFAULT_OPTIONS.removeUrls, true);
});

test("text that resembles HTML remains plain text", () => {
  const text = '<script>alert("test")</script> <img src=x onerror=alert(1)>';
  assert.equal(prepareText(text).text, text);
});
