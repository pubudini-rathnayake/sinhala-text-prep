"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const core = require("../src/prep-core.js");
const { makeReport, downloadName, decodeFileBytes } = require("../src/app.js");

const appSource = fs.readFileSync(path.join(__dirname, "../src/app.js"), "utf8");
const encoder = new TextEncoder();

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

// A deliberately small DOM substitute exercises event order and export state.
// Browser layout, native dialogs and clipboard permissions need a real browser.
function appHarness(clipboard) {
  const elements = new Map();
  const downloads = [];
  const blobs = new Map();
  let nextBlob = 0;
  function element(id = "") {
    const handlers = new Map();
    return {
      id, value: "", textContent: "", className: "", disabled: false,
      checked: false, hidden: false, files: [], children: [], style: {},
      classList: { add() {}, remove() {} },
      addEventListener(name, handler) {
        if (!handlers.has(name)) handlers.set(name, []);
        handlers.get(name).push(handler);
      },
      async dispatch(name, properties = {}) {
        const event = { target: this, preventDefault() {}, ...properties };
        return Promise.all((handlers.get(name) || []).map(handler => handler(event)));
      },
      click() {
        if (this.download) downloads.push({ name: this.download, blob: blobs.get(this.href) });
        else return this.dispatch("click");
      },
      focus() { this.focused = true; },
      select() { this.selected = true; },
      setAttribute(name, value) { this[name] = value; },
      appendChild(child) { this.children.push(child); },
      replaceChildren(...children) { this.children = children; },
      remove() {}, showModal() {}, close() {},
    };
  }
  const get = id => {
    if (!elements.has(id)) elements.set(id, element(id));
    return elements.get(id);
  };
  for (const [key, checked] of Object.entries(core.DEFAULT_OPTIONS)) get(key).checked = checked;
  get("summaryBody").hidden = true;
  for (const id of ["copyButton", "downloadButton", "reportButton"]) get(id).disabled = true;
  const document = { getElementById: get, createElement: () => element(), body: element("body") };
  const context = {
    document, SinhalaTextPrepCore: core, TextDecoder, Uint8Array, Blob,
    navigator: { clipboard }, Intl, Date,
    URL: {
      createObjectURL(blob) { const url = "blob:test-" + ++nextBlob; blobs.set(url, blob); return url; },
      revokeObjectURL(url) { blobs.delete(url); },
    },
    // Revocation timing is a browser concern; keep fake blobs readable in tests.
    setTimeout() {},
  };
  vm.runInNewContext(appSource, context, { filename: "src/app.js" });
  return {
    get, downloads,
    async input(text) { get("original").value = text; await get("original").dispatch("input"); },
    async prepare() { await get("prepareButton").dispatch("click"); },
    async import(file) { get("fileInput").files = [file]; await get("fileInput").dispatch("change"); },
  };
}

test("UTF-8 file decoding preserves Sinhala joining characters and a deliberate BOM", () => {
  const input = "\uFEFFශ්‍රී ලංකාව\nක්\u200Cක 👩‍💻";
  assert.equal(decodeFileBytes(encoder.encode(input).buffer), input);
  assert.equal(decodeFileBytes(encoder.encode(input)), input);
});

test("malformed UTF-8 and over-limit file bytes are rejected, not silently repaired", () => {
  for (const bytes of [[0xC3, 0x28], [0xED, 0xA0, 0x80], [0xFF, 0xFE, 0x41, 0]]) {
    assert.throws(() => decodeFileBytes(new Uint8Array(bytes)), /not valid UTF-8/);
  }
  assert.throws(() => decodeFileBytes(new Uint8Array(core.MAX_INPUT_BYTES + 1)), /larger than 2 MiB/);
});

test("export filenames use a safe basename and retain a plain-text extension", () => {
  assert.equal(downloadName("C:\\private\\notes.txt"), "prepared-notes.txt");
  assert.equal(downloadName("../../සිංහල.txt"), "prepared-සිංහල.txt");
  assert.equal(downloadName("<notes>:?*.txt"), "prepared-notes.txt");
  assert.equal(downloadName("CON.txt"), "prepared-CON.txt");
  assert.equal(downloadName(".txt"), "sinhala-text-prep.txt");
  assert.equal(downloadName(null), "sinhala-text-prep.txt");
});

test("report fields contain only settings and counts, even if result metadata includes secrets", () => {
  const secret = "sensitive-person-unique-59183";
  const result = core.prepareText(secret + "  ශ්‍රී ලංකාව");
  result.filename = "private-client-record-59183.txt";
  result.input = secret;
  const report = makeReport(result, "2026-12-03T00:00:00.000Z");
  const serialized = JSON.stringify(report);
  assert.equal(report.generatedAt, "2026-12-03T00:00:00.000Z");
  assert.equal(serialized.includes(secret), false);
  assert.equal(serialized.includes(result.filename), false);
  assert.equal(Object.hasOwn(report, "text"), false);
  assert.equal(Object.hasOwn(report, "input"), false);
  assert.equal(Object.hasOwn(report, "filename"), false);
  assert.equal(report.after.characters, result.after.characters);
});

test("editing text or cleanup options disables stale exports until prepared again", async () => {
  const app = appHarness();
  await app.input("  ශ්‍රී   ලංකාව  ");
  await app.prepare();
  assert.equal(app.get("prepared").value, "ශ්‍රී ලංකාව");
  assert.equal(app.get("downloadButton").disabled, false);
  await app.input("new input");
  for (const id of ["copyButton", "downloadButton", "reportButton"]) assert.equal(app.get(id).disabled, true);
  assert.equal(app.get("outputState").textContent, "Needs update");
  await app.prepare();
  app.get("removeUrls").checked = false;
  await app.get("removeUrls").dispatch("change");
  for (const id of ["copyButton", "downloadButton", "reportButton"]) assert.equal(app.get(id).disabled, true);
  await app.get("clearButton").dispatch("click");
  assert.equal(app.get("original").value, "");
  assert.equal(app.get("prepared").value, "");
  assert.equal(app.get("summaryBody").hidden, true);
});

test("a delayed file read cannot overwrite text edited while it was opening", async () => {
  const app = appHarness();
  const pending = deferred();
  const importing = app.import({ name: "slow.txt", size: 9, arrayBuffer: () => pending.promise });
  assert.equal(app.get("prepareButton").disabled, true);
  assert.equal(app.get("clearButton").disabled, false);
  await app.input("newer typed text");
  pending.resolve(encoder.encode("old file").buffer);
  await importing;
  assert.equal(app.get("original").value, "newer typed text");
  assert.equal(app.get("prepareButton").disabled, false);
});

test("overlapping file reads keep the last requested file when reads finish out of order", async () => {
  const app = appHarness();
  const first = deferred();
  const second = deferred();
  const firstImport = app.import({ name: "first.txt", size: 5, arrayBuffer: () => first.promise });
  const secondImport = app.import({ name: "second.txt", size: 6, arrayBuffer: () => second.promise });
  second.resolve(encoder.encode("second").buffer);
  await secondImport;
  first.resolve(encoder.encode("first").buffer);
  await firstImport;
  assert.equal(app.get("original").value, "second");
  assert.equal(app.get("sourceLabel").textContent, "second.txt");
});

test("a failed UTF-8 import preserves the original and keeps old exports disabled", async () => {
  const app = appHarness();
  await app.input("original text");
  await app.prepare();
  await app.import({ name: "invalid.txt", size: 2, arrayBuffer: async () => new Uint8Array([0xC3, 0x28]).buffer });
  assert.equal(app.get("original").value, "original text");
  for (const id of ["copyButton", "downloadButton", "reportButton"]) assert.equal(app.get(id).disabled, true);
  assert.match(app.get("message").textContent, /not valid UTF-8/);
});

test("text resembling HTML stays in text fields, and downloaded reports omit its contents", async () => {
  const app = appHarness();
  const text = '<img src=x onerror="alert(1)"> ශ්‍රී';
  await app.input(text);
  await app.prepare();
  assert.equal(app.get("prepared").value, text);
  await app.get("downloadButton").dispatch("click");
  await app.get("reportButton").dispatch("click");
  assert.equal(app.downloads.length, 2);
  assert.equal(app.downloads[0].blob.type, "text/plain;charset=utf-8");
  assert.equal(await app.downloads[0].blob.text(), text);
  const report = await app.downloads[1].blob.text();
  assert.equal(app.downloads[1].blob.type, "application/json;charset=utf-8");
  assert.equal(report.includes("onerror"), false);
  assert.equal(JSON.parse(report).after.characters, Array.from(text).length);
});

test("clipboard permission failure selects the preview and explains manual copying", async () => {
  const app = appHarness({ writeText: async () => { throw new Error("denied"); } });
  await app.input("ශ්‍රී ලංකාව");
  await app.prepare();
  await app.get("copyButton").dispatch("click");
  assert.equal(app.get("prepared").selected, true);
  assert.match(app.get("message").textContent, /Ctrl\+C or Command\+C/);
  assert.doesNotMatch(app.get("message").textContent, /copied to your clipboard/);
});

test("an old clipboard rejection cannot select a cleared preview or overwrite its status", async () => {
  const pending = deferred();
  const app = appHarness({ writeText: () => pending.promise });
  await app.input("copy candidate");
  await app.prepare();
  const copying = app.get("copyButton").dispatch("click");
  await app.get("clearButton").dispatch("click");
  const clearMessage = app.get("message").textContent;
  pending.reject(new Error("denied after clear"));
  await copying;
  assert.equal(app.get("prepared").selected, undefined);
  assert.equal(app.get("message").textContent, clearMessage);
});
