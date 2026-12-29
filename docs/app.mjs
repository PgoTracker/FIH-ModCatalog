import { categories, icons, translations, repository, makeEntry, checkRepository } from "./catalog.mjs";

const byId = id => document.getElementById(id);
const form = byId("submission");
const repo = byId("repo");
const check = byId("check-release");
const repoStatus = byId("repo-status");
const releasePreview = byId("preview-release");
const review = byId("review");
const editStep = byId("edit-step");
const reviewStep = byId("review-step");
const formStatus = byId("form-status");
const json = byId("json");
const copy = byId("copy-json");
const download = byId("download-json");
const outputStatus = byId("output-status");
let output = "";
let checkId = 0;
const iconGlyphs = {
  edit: "✎", timer: "◷", palette: "◉", flight: "➤", person: "●", bolt: "ϟ", link: "∞",
  visibility: "◎", translate: "A", camera: "▣", chat: "…", image: "▧", lock: "▣",
  videocam: "▶", brush: "╱", sparkle: "✦", brightness: "☀", hook: "⌝", hanger: "◇", tag: "◆"
};

for (const [id, values] of [["category", categories], ["icon", icons]]) {
  for (const value of values) byId(id).add(new Option(value[0].toUpperCase() + value.slice(1), value));
}
for (const [code, language] of Object.entries(translations)) {
  const field = document.createElement("div");
  field.className = "field";
  const label = document.createElement("label");
  label.htmlFor = code;
  label.textContent = language;
  const area = document.createElement("textarea");
  area.id = area.name = code;
  area.rows = 2;
  field.append(label, area);
  byId("translations").append(field);
}

function status(element, message, state) {
  element.textContent = message;
  element.dataset.state = state ?? "";
}

function releaseStatus(message, state) {
  status(repoStatus, message, state);
  status(releasePreview, message, state);
}

function showReview(show) {
  form.hidden = show;
  review.hidden = !show;
  (show ? editStep : reviewStep).removeAttribute("aria-current");
  (show ? reviewStep : editStep).setAttribute("aria-current", "step");
  byId(show ? "review-title" : "repo").focus({ preventScroll: true });
  byId("edit-step").scrollIntoView({ block: "nearest" });
}

editStep.addEventListener("click", () => { if (form.hidden) showReview(false); });
reviewStep.addEventListener("click", () => { if (output) showReview(true); });
byId("back-to-edit").addEventListener("click", () => showReview(false));

function preview() {
  const fields = new FormData(form);
  byId("preview-category").textContent = fields.get("category") || "Category";
  byId("preview-icon").textContent = iconGlyphs[fields.get("icon")] ?? "+";
  byId("preview-name").textContent = fields.get("title").trim() || "Your mod";
  byId("preview-author").textContent = fields.get("author").trim() || "Author name";
  byId("preview-copy").textContent = fields.get("en").trim() || "Your description will appear here.";
  byId("preview-beta").hidden = !fields.has("beta");
}
form.addEventListener("input", () => {
  preview();
  status(formStatus, "");
  if (!output) return;
  output = "";
  json.textContent = "";
  reviewStep.disabled = copy.disabled = download.disabled = true;
  status(outputStatus, "");
});
repo.addEventListener("input", () => {
  checkId++;
  check.disabled = false;
  status(repoStatus, "Publish a release containing a ZIP or DLL before submitting.");
  status(releasePreview, "Check your repository to verify a release asset.");
});

check.addEventListener("click", async () => {
  const id = ++checkId;
  check.disabled = true;
  try {
    const value = repository(repo.value);
    releaseStatus("Checking GitHub…");
    const result = await checkRepository(value);
    if (id !== checkId) return;
    if (result.duplicate) releaseStatus("Already in the catalog. Edit the existing entry when submitting an update.", "error");
    else if (!result.tag) releaseStatus("No published release found.", "error");
    else if (!result.asset) releaseStatus(`Release ${result.tag} has no ZIP or DLL asset.`, "error");
    else releaseStatus(`Found ${result.tag} · ${result.asset}.${result.duplicate === null ? " Duplicate check unavailable." : " No duplicate found."}`, "good");
  } catch (error) {
    if (id === checkId) releaseStatus(error.message, "error");
  } finally {
    if (id === checkId) check.disabled = false;
  }
});

form.addEventListener("submit", event => {
  event.preventDefault();
  try {
    const entry = makeEntry(new FormData(form));
    output = JSON.stringify(entry, null, 2);
    json.textContent = output;
    reviewStep.disabled = copy.disabled = download.disabled = false;
    showReview(true);
  } catch (error) {
    status(formStatus, error.message, "error");
  }
});

copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(output);
    status(outputStatus, "Copied to clipboard.", "good");
  } catch {
    status(outputStatus, "Copy is unavailable. Select the JSON or use Download JSON.", "error");
  }
});
download.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([output + "\n"], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "mod-catalog-entry.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
