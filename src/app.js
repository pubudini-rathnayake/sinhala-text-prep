/* Copyright (c) 2026 Pubudini Rathnayake. MIT License. */
(function startApp(root) {
  "use strict";
  const core = typeof module === "object" && module.exports ? require("./prep-core.js") : root.SinhalaTextPrepCore;

  function makeReport(result, createdAt) {
    return {
      application: "Sinhala Text Prep",
      version: core.VERSION,
      generatedAt: createdAt || new Date().toISOString(),
      options: Object.assign({}, result.options),
      changed: result.changed,
      before: result.before,
      after: result.after,
      changes: Object.assign({}, result.changes),
      countingNotes: {
        characters: "Unicode code points, not grapheme clusters",
        words: "Whitespace-separated pieces, not linguistic word segmentation",
        scripts: "Sinhala, Latin, and other Unicode letters; not language detection"
      },
      privacy: "This report contains settings and counts only. No input text, output text, or filename is included."
    };
  }
  function downloadName(fileName) {
    const raw = typeof fileName === "string" ? fileName : "";
    const base = raw.replace(/\\/g, "/").split("/").pop().replace(/\.[^.]*$/u, "");
    const safe = base.replace(/[\u0000-\u001F\u007F<>:"|?*]/gu, "").replace(/^[. ]+|[. ]+$/gu, "").slice(0, 90);
    return (safe ? "prepared-" + safe : "sinhala-text-prep") + ".txt";
  }
  function decodeFileBytes(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes.byteLength > core.MAX_INPUT_BYTES) throw new RangeError("This file is larger than 2 MiB. Please choose a smaller .txt file.");
    try {
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch (_) {
      throw new TypeError("This file is not valid UTF-8. Save a UTF-8 .txt copy in your text editor, then open that copy.");
    }
  }
  const helpers = Object.freeze({ makeReport, downloadName, decodeFileBytes });
  if (typeof module === "object" && module.exports) module.exports = helpers;
  root.SinhalaTextPrepAppHelpers = helpers;
  if (!root.document) return;

  const byId = id => document.getElementById(id);
  const el = {};
  for (const id of ["original", "prepared", "prepareButton", "copyButton", "downloadButton", "reportButton", "sampleButton", "clearButton", "openFileButton", "fileInput", "dropArea", "sourceLabel", "inputStats", "outputStats", "outputState", "message", "summaryEmpty", "summaryBody", "linksMetric", "spacingMetric", "characterMetric", "changeDetails", "scriptBar", "sinhalaBar", "latinBar", "otherBar", "sinhalaPercent", "latinPercent", "otherPercent", "resetOptions", "helpButton", "privacyButton", "helpDialog", "privacyDialog", "closeHelp", "closePrivacy"]) el[id] = byId(id);
  const optionKeys = Object.keys(core.DEFAULT_OPTIONS);
  const format = number => new Intl.NumberFormat("en-US").format(number);
  let currentResult = null;
  let sourceFileName = "";
  let readGeneration = 0;
  let reading = false;
  const SAMPLE = "  ශ්‍රී ලංකාව   ලස්සන රටකි.  \n\nප්‍රිය මිතුරනි,   සාදරයෙන් පිළිගනිමු.\nඅපි   අද පාඩම් කරමු.\n\nResearch notes:\t\tSinhala and English can stay together.\nවැඩිදුර තොරතුරු: https://example.com/notes\n  ස්තුතියි!  ";

  function setMessage(text, kind) {
    el.message.textContent = text;
    el.message.className = "message" + (kind ? " " + kind : "");
  }
  function readOptions() {
    const options = {};
    optionKeys.forEach(key => { options[key] = byId(key).checked; });
    return options;
  }
  function disableExports() {
    el.copyButton.disabled = true;
    el.downloadButton.disabled = true;
    el.reportButton.disabled = true;
  }
  function invalidate(message) {
    currentResult = null;
    disableExports();
    const hasPreview = el.prepared.value.length > 0 || !el.summaryBody.hidden;
    el.outputState.textContent = hasPreview ? "Needs update" : "Awaiting text";
    el.outputState.className = "state-label" + (hasPreview ? " stale" : "");
    if (hasPreview) el.outputStats.textContent = "Prepare again to update this preview";
    if (message) setMessage(message);
  }
  function inputWithinLimit() {
    return core.utf8ByteLength(el.original.value) <= core.MAX_INPUT_BYTES;
  }
  function refreshInputStats() {
    const text = el.original.value;
    const bytes = core.utf8ByteLength(text);
    el.clearButton.disabled = !text.length && !sourceFileName && !reading;
    if (bytes > core.MAX_INPUT_BYTES) {
      el.inputStats.textContent = format(bytes) + " bytes · above the 2 MiB limit";
      el.prepareButton.disabled = true;
      setMessage("This text is larger than 2 MiB in UTF-8. Please use a smaller selection.", "error");
      return;
    }
    const stats = core.getTextStats(text);
    el.inputStats.textContent = format(stats.characters) + " characters · " + format(stats.words) + " words";
    el.prepareButton.disabled = reading || !text.length;
  }
  function cancelPendingRead() {
    readGeneration += 1;
    reading = false;
  }
  function resetSummary() {
    el.summaryBody.hidden = true;
    el.summaryEmpty.hidden = false;
    el.prepared.value = "";
    el.outputStats.textContent = "Ready when you are";
    el.outputState.textContent = "Awaiting text";
    el.outputState.className = "state-label";
  }
  function addChip(text) {
    const chip = document.createElement("span");
    chip.className = "change-chip";
    chip.textContent = text;
    el.changeDetails.appendChild(chip);
  }
  function renderResult(result) {
    el.prepared.value = result.text;
    el.outputState.textContent = result.changed ? "Prepared" : "Already tidy";
    el.outputState.className = "state-label ready";
    el.outputStats.textContent = format(result.after.characters) + " characters · " + format(result.after.words) + " words";
    el.summaryEmpty.hidden = true;
    el.summaryBody.hidden = false;
    el.linksMetric.textContent = format(result.changes.urlsRemoved);
    el.spacingMetric.textContent = format(result.changes.spaceRunsAdjusted + result.changes.linesTrimmed);
    el.characterMetric.textContent = format(result.before.characters) + " / " + format(result.after.characters);
    el.changeDetails.replaceChildren();
    if (!result.changed) addChip("No changes needed");
    if (result.changes.unicodeNormalized) addChip("Unicode normalized to NFC");
    if (result.changes.linesTrimmed) addChip(format(result.changes.linesTrimmed) + " line edges trimmed");
    if (result.changes.spaceRunsAdjusted) addChip(format(result.changes.spaceRunsAdjusted) + " space runs adjusted");
    if (result.changes.lineEndingsNormalized) addChip(format(result.changes.lineEndingsNormalized) + " line endings standardized");
    if (result.changes.lineBreaksReplaced) addChip(format(result.changes.lineBreaksReplaced) + " line breaks replaced");
    if (result.changes.zeroWidthSpacesRemoved) addChip(format(result.changes.zeroWidthSpacesRemoved) + " zero-width spaces removed");
    if (result.options.preserveLineBreaks) addChip("Line breaks kept");
    const mix = result.after.percentages;
    for (const script of ["sinhala", "latin", "other"]) {
      el[script + "Bar"].style.width = mix[script] + "%";
      el[script + "Percent"].textContent = mix[script] + "%";
    }
    el.scriptBar.setAttribute("aria-label", result.after.letters.total ? "Letter script mix: Sinhala " + mix.sinhala + " percent, Latin " + mix.latin + " percent, other " + mix.other + " percent." : "The prepared text contains no letters.");
    el.copyButton.disabled = !result.text.length;
    el.downloadButton.disabled = false;
    el.reportButton.disabled = false;
  }
  function prepare() {
    if (reading || !el.original.value.length) return;
    invalidate();
    try {
      const result = core.prepareText(el.original.value, readOptions());
      currentResult = result;
      renderResult(result);
      setMessage(result.changed ? "Prepared. Review the copy before downloading; your original text is unchanged." : "Your text is already tidy with these settings. You can download a copy or the report.", "success");
    } catch (error) {
      setMessage(error instanceof RangeError ? error.message : "This text could not be prepared. Check the input and try again.", "error");
      el.outputState.textContent = "Check input";
      el.outputState.className = "state-label stale";
    }
  }
  function downloadBlob(contents, type, name) {
    const blob = new Blob([contents], { type: type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(file) {
    if (!file) return;
    const token = ++readGeneration;
    reading = true;
    invalidate("Opening your text file…");
    refreshInputStats();
    try {
      if (!/\.txt$/iu.test(file.name)) throw new TypeError("Please choose a .txt file saved as UTF-8.");
      if (file.size > core.MAX_INPUT_BYTES) throw new RangeError("This file is larger than 2 MiB. Please choose a smaller .txt file.");
      const buffer = await file.arrayBuffer();
      const text = decodeFileBytes(buffer);
      if (token !== readGeneration) return;
      el.original.value = text;
      sourceFileName = file.name;
      el.sourceLabel.textContent = file.name;
      resetSummary();
      reading = false;
      refreshInputStats();
      setMessage(text.length ? "File opened locally. Choose your settings, then prepare the text." : "This file is empty. You can paste text or open a different file.");
      el.original.focus();
    } catch (error) {
      if (token !== readGeneration) return;
      reading = false;
      refreshInputStats();
      setMessage(error instanceof TypeError || error instanceof RangeError ? error.message : "The file could not be read. Please try opening it again.", "error");
    } finally {
      if (token === readGeneration) {
        reading = false;
        el.fileInput.value = "";
        refreshInputStats();
      }
    }
  }

  el.prepareButton.addEventListener("click", prepare);
  el.original.addEventListener("input", () => {
    cancelPendingRead();
    invalidate(el.original.value.length ? "Text changed. Prepare it again to update the preview." : "Start with your own text or try the sample.");
    if (!el.original.value.length) resetSummary();
    refreshInputStats();
  });
  optionKeys.forEach(key => byId(key).addEventListener("change", () => {
    invalidate("Settings changed. Prepare the text again to update the preview.");
    refreshInputStats();
  }));
  el.resetOptions.addEventListener("click", () => {
    optionKeys.forEach(key => { byId(key).checked = core.DEFAULT_OPTIONS[key]; });
    invalidate("Default settings restored. Prepare the text to update the preview.");
    refreshInputStats();
  });
  el.sampleButton.addEventListener("click", () => {
    cancelPendingRead();
    sourceFileName = "";
    el.sourceLabel.textContent = "Synthetic sample · edit it to explore";
    el.original.value = SAMPLE;
    invalidate();
    refreshInputStats();
    prepare();
  });
  el.clearButton.addEventListener("click", () => {
    cancelPendingRead();
    sourceFileName = "";
    el.original.value = "";
    el.sourceLabel.textContent = "Paste your text, or open a .txt file";
    el.fileInput.value = "";
    invalidate();
    resetSummary();
    refreshInputStats();
    setMessage("Text cleared from the app. Start with your own text or try the sample.");
    el.original.focus();
  });
  el.openFileButton.addEventListener("click", () => el.fileInput.click());
  el.fileInput.addEventListener("change", () => importFile(el.fileInput.files[0]));
  ["dragenter", "dragover"].forEach(event => el.dropArea.addEventListener(event, e => {
    if (!Array.from(e.dataTransfer.types || []).includes("Files")) return;
    e.preventDefault();
    el.dropArea.classList.add("drag-over");
  }));
  ["dragleave", "drop"].forEach(event => el.dropArea.addEventListener(event, () => el.dropArea.classList.remove("drag-over")));
  el.dropArea.addEventListener("drop", e => {
    if (!e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault();
    if (e.dataTransfer.files.length !== 1) {
      cancelPendingRead();
      invalidate();
      refreshInputStats();
      setMessage("Please open one .txt file at a time.", "error");
      return;
    }
    importFile(e.dataTransfer.files[0]);
  });
  el.copyButton.addEventListener("click", async () => {
    if (!currentResult || !currentResult.text.length) return;
    const result = currentResult;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(result.text);
      if (currentResult !== result) return;
      setMessage("Prepared text copied to your clipboard.", "success");
    } catch (_) {
      if (currentResult !== result) return;
      el.prepared.focus();
      el.prepared.select();
      setMessage("The browser did not allow clipboard access. The preview is selected; press Ctrl+C or Command+C to copy it.");
    }
  });
  el.downloadButton.addEventListener("click", () => {
    if (!currentResult) return;
    downloadBlob(currentResult.text, "text/plain;charset=utf-8", downloadName(sourceFileName));
    setMessage("Your cleaned .txt download is ready. Check your browser’s downloads.", "success");
  });
  el.reportButton.addEventListener("click", () => {
    if (!currentResult) return;
    downloadBlob(JSON.stringify(makeReport(currentResult), null, 2) + "\n", "application/json;charset=utf-8", "sinhala-text-prep-report.json");
    setMessage("Report downloaded with settings and counts only. It contains no text or filename.", "success");
  });
  for (const [open, close, dialog] of [["helpButton", "closeHelp", "helpDialog"], ["privacyButton", "closePrivacy", "privacyDialog"]]) {
    el[open].addEventListener("click", () => el[dialog].showModal());
    el[close].addEventListener("click", () => el[dialog].close());
    el[dialog].addEventListener("click", event => {
      if (event.target !== el[dialog]) return;
      const box = el[dialog].getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) el[dialog].close();
    });
  }
  refreshInputStats();
})(typeof globalThis !== "undefined" ? globalThis : this);
