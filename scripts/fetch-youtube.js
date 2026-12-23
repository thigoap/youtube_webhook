/**
 * Fetch the latest YouTube video for a channel and write src/_data/youtube.json.
 *
 * Primary mode: YouTube Data API v3 (requires YOUTUBE_API_KEY).
 * Fallback mode: public RSS/Atom feed (no key) when YOUTUBE_CHANNEL_ID is set.
 *
 * Env vars:
 *   YOUTUBE_API_KEY     (optional but recommended) - YouTube Data API v3 key
 *   YOUTUBE_CHANNEL_ID  (required) - Channel ID (starts with UC...)
 *   YOUTUBE_CHANNEL_URL (optional) - Public channel URL for display/fallback
 *
 * Usage:
 *   node scripts/fetch-youtube.js
 *
 * This script is safe to run in CI (GitHub Actions). It never prints secrets.
 */

const fs = require("fs");
const path = require("path");
const https = require("https");
const { loadEnvFile } = require("process");

if (!process.env.GITHUB_ACTIONS) {
  process.loadEnvFile(path.join(__dirname, "..", ".env"));
}

const ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(ROOT, "src", "_data", "youtube.json");

const API_KEY = process.env.YOUTUBE_API_KEY || "";
const CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID || "";
const CHANNEL_URL =
  process.env.YOUTUBE_CHANNEL_URL ||
  (CHANNEL_ID ? `https://www.youtube.com/channel/${CHANNEL_ID}` : "https://www.youtube.com/");

function log(msg) {
  console.log(`[youtube] ${msg}`);
}
function warn(msg) {
  console.warn(`[youtube] WARN: ${msg}`);
}
function fail(msg) {
  console.error(`[youtube] ERROR: ${msg}`);
  process.exit(1);
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "bernardo-pascowitch-site/1.0" } }, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 300)}`));
          }
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`Invalid JSON: ${e.message}`));
          }
        });
      })
      .on("error", reject);
  });
}

function getText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "bernardo-pascowitch-site/1.0" } }, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 300)}`));
          }
          resolve(data);
        });
      })
      .on("error", reject);
  });
}

function decodeXml(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function pickThumb(thumbnails, videoId) {
  if (thumbnails) {
    const order = ["maxres", "standard", "high", "medium", "default"];
    for (const k of order) {
      if (thumbnails[k] && thumbnails[k].url) return thumbnails[k].url;
    }
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

async function fetchViaApi() {
  if (!API_KEY) throw new Error("YOUTUBE_API_KEY not set");
  if (!CHANNEL_ID) throw new Error("YOUTUBE_CHANNEL_ID not set");

  const searchUrl =
    "https://www.googleapis.com/youtube/v3/search" +
    `?key=${encodeURIComponent(API_KEY)}` +
    `&channelId=${encodeURIComponent(CHANNEL_ID)}` +
    "&part=snippet,id&order=date&maxResults=1&type=video";

  log("Fetching latest video via YouTube Data API...");
  const search = await getJson(searchUrl);
  const item = search.items && search.items[0];
  if (!item || !item.id || !item.id.videoId) {
    throw new Error("No video found in API response.");
  }

  const videoId = item.id.videoId;
  // Fetch full snippet for better thumbnail/description
  const videosUrl =
    "https://www.googleapis.com/youtube/v3/videos" +
    `?key=${encodeURIComponent(API_KEY)}` +
    `&id=${encodeURIComponent(videoId)}` +
    "&part=snippet";

  const videos = await getJson(videosUrl);
  const v = videos.items && videos.items[0];
  const snippet = (v && v.snippet) || item.snippet || {};

  return {
    videoId,
    title: snippet.title || "Vídeo",
    description: (snippet.description || "").slice(0, 240),
    thumbnail: pickThumb(snippet.thumbnails, videoId),
    thumbnailIsPlaceholder: false,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    publishedAt: snippet.publishedAt || new Date().toISOString(),
  };
}

async function fetchViaFeed() {
  if (!CHANNEL_ID) throw new Error("YOUTUBE_CHANNEL_ID not set for RSS fallback");
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(CHANNEL_ID)}`;
  log("Fetching latest video via public RSS feed (fallback)...");
  const xml = await getText(feedUrl);

  const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/);
  if (!entryMatch) throw new Error("No <entry> found in feed.");
  const entry = entryMatch[1];

  const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
  const titleMatch = entry.match(/<title>([\s\S]*?)<\/title>/);
  const publishedMatch = entry.match(/<published>([^<]+)<\/published>/);
  const thumbMatch = entry.match(/<media:thumbnail[^>]+url="([^"]+)"/);
  const descMatch = entry.match(/<media:description>([\s\S]*?)<\/media:description>/);

  if (!idMatch) throw new Error("No videoId found in feed entry.");
  const videoId = decodeXml(idMatch[1]);

  return {
    videoId,
    title: decodeXml(titleMatch ? titleMatch[1] : "Vídeo"),
    description: decodeXml(descMatch ? descMatch[1] : "").slice(0, 240),
    thumbnail: thumbMatch ? decodeXml(thumbMatch[1]) : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    thumbnailIsPlaceholder: false,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    publishedAt: decodeXml(publishedMatch ? publishedMatch[1] : new Date().toISOString()),
  };
}

async function main() {
  if (!CHANNEL_ID) {
    fail("YOUTUBE_CHANNEL_ID is required. Set it as an environment variable (GitHub Secret).");
  }

  let latest;
  try {
    latest = await fetchViaApi();
  } catch (apiErr) {
    warn(`API fetch failed (${apiErr.message}). Trying RSS fallback...`);
    try {
      latest = await fetchViaFeed();
    } catch (feedErr) {
      fail(`Could not fetch latest video. API: ${apiErr.message} | RSS: ${feedErr.message}`);
    }
  }

  const payload = {
    _placeholderNote:
      "Este arquivo é atualizado automaticamente pelo script scripts/fetch-youtube.js (YouTube Data API/RSS). Não edite manualmente em produção.",
    channelUrl: CHANNEL_URL,
    latest,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2) + "\n", "utf8");
  log(`Updated ${path.relative(ROOT, OUT_FILE)}`);
  log(`Latest: ${latest.title} (${latest.videoId})`);
}

main().catch((err) => fail(err.message));
