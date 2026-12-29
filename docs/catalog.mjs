export const categories = ["cosmetic", "graphics", "practice", "challenge", "multiplayer", "creation"];
export const icons = ["edit", "timer", "palette", "flight", "person", "bolt", "link", "visibility",
  "translate", "camera", "chat", "image", "lock", "videocam", "brush", "sparkle", "brightness", "hook", "hanger", "tag"];
export const translations = { es: "Spanish", fr: "French", ru: "Russian", pl: "Polish", ar: "Arabic", zh: "Chinese", ko: "Korean" };

export function repository(value) {
  const repo = value.trim().replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "").replace(/\.git$/i, "");
  if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo) || /\/(?:\.|\.\.)$/.test(repo)) {
    throw new Error("Enter a GitHub repository as owner/name or a GitHub repository URL.");
  }
  return repo;
}

export function makeEntry(fields) {
  const repo = repository(fields.get("repo") ?? "");
  const title = (fields.get("title") ?? "").trim();
  const author = (fields.get("author") ?? "").trim();
  const category = fields.get("category");
  const icon = fields.get("icon");
  const en = (fields.get("en") ?? "").trim();
  if (!title || !author || !en || !categories.includes(category) || !icons.includes(icon)) {
    throw new Error("Enter a mod name, author, category, icon, and English description.");
  }
  const description = { en };
  for (const code of Object.keys(translations)) {
    const text = (fields.get(code) ?? "").trim();
    if (text) description[code] = text;
  }
  const entry = { repo, title, author, category, icon, description };
  if (fields.has("beta")) entry.beta = true;
  return entry;
}

export async function checkRepository(repo, fetcher = fetch) {
  const catalogCheck = fetcher("https://raw.githubusercontent.com/PgoTracker/FIH-ModCatalog/main/mods.json", { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    })
    .then(catalog => catalog.mods.some(mod => mod.repo.toLowerCase() === repo.toLowerCase()))
    .catch(() => null);

  const base = `https://api.github.com/repos/${repo.split("/").map(encodeURIComponent).join("/")}`;
  const options = { headers: { Accept: "application/vnd.github+json" } };
  let response = await fetcher(`${base}/releases/latest`, options);
  let release;
  if (response.status === 404) {
    response = await fetcher(`${base}/releases?per_page=1`, options);
    if (response.status === 404) throw new Error("Repository not found. Confirm that the URL is correct and the repo is public.");
    if (response.ok) [release] = await response.json();
  } else if (response.ok) {
    release = await response.json();
  }
  if (response.status === 403 || response.status === 429) throw new Error("GitHub limited release checks. Try again later or check the release on GitHub.");
  if (!response.ok) throw new Error("GitHub could not check the release. Try again or check it on GitHub.");
  const duplicate = await catalogCheck;
  const asset = release?.assets?.find(item => /\.(zip|dll)$/i.test(item.name));
  return { duplicate, tag: release?.tag_name, asset: asset?.name };
}
