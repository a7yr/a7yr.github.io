const { Client, GatewayIntentBits } = require('discord.js');
const http = require('http');

// --- CONFIG ---
const DISCORD_TOKEN = process.env.DISCORD_TOKEN; // Render ke Environment Variables mein daalna
const TARGET_USER_ID = "1361388932880666634"; // Apni 18-digit Discord User ID daal
const FIREBASE_BASE = "https://a7yrshitvc-default-rtdb.asia-southeast1.firebasedatabase.app";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences // Discord Developer Portal mein Presence Intent ON rakhna!
  ]
});

let lastTrackKey = "";

// Keep-Alive HTTP Server for Render + UptimeRobot
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: "alive", bot: client.user ? client.user.tag : "starting" }));
});
server.listen(process.env.PORT || 3000, () => {
  console.log("Keep-alive server running...");
});

// iTunes se High-Res Album Art nikalne ke liye (Fallback)
async function getItunesArt(title, artist) {
  try {
    const cleanT = (title || "").replace(/\(.*?\)|\[.*?\]/g, "").replace(/feat\.?|ft\.?/gi, "").trim();
    const cleanA = (artist || "").split(/&|,/)[0].trim();
    const query = encodeURIComponent(`${cleanT} ${cleanA}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${query}&entity=song&limit=1`);
    const data = await res.json();
    if (data && data.results && data.results.length > 0 && data.results[0].artworkUrl100) {
      return data.results[0].artworkUrl100.replace("100x100bb", "600x600bb");
    }
  } catch (e) {}
  return "";
}

// Discord Presence se Music Extract karna (Apple Music / Spotify / Cider / etc.)
function extractMusicActivity(presence) {
  if (!presence || !presence.activities) return null;

  const musicAct = presence.activities.find(act =>
    act.type === 2 || // Listening to
    (act.name && /apple music|spotify|music|cider/i.test(act.name))
  );

  if (!musicAct) return null;

  const title = musicAct.details || musicAct.name || "Unknown Track";
  const artist = musicAct.state || "Unknown Artist";

  let rawArt = "";
  if (musicAct.assets && musicAct.assets.largeImage) {
    const img = musicAct.assets.largeImage;
    if (img.startsWith("mp:external/")) {
      rawArt = "https://" + img.replace(/^mp:external\/[^/]+\/https\//, "");
    } else if (img.startsWith("spotify:")) {
      rawArt = "https://i.scdn.co/image/" + img.replace("spotify:", "");
    } else if (musicAct.applicationId) {
      rawArt = `https://cdn.discordapp.com/app-assets/${musicAct.applicationId}/${img}.png`;
    }
  }

  return { title, artist, rawArt, app: musicAct.name };
}

async function syncToFirebase(presence) {
  try {
    const track = extractMusicActivity(presence);

    if (!track) {
      const currentRes = await fetch(`${FIREBASE_BASE}/current_track.json`);
      const currentData = await currentRes.json();
      if (currentData && currentData.isPlaying) {
        currentData.isPlaying = false;
        currentData.updatedAt = Date.now();
        await fetch(`${FIREBASE_BASE}/current_track.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentData)
        });
      }
      return;
    }

    const currentKey = `${track.title}-${track.artist}`;
    const art = track.rawArt || await getItunesArt(track.title, track.artist);

    // 1. Update Current Track
    const nowPayload = {
      title: track.title,
      artist: track.artist,
      art: art,
      app: track.app || "Apple Music",
      isPlaying: true,
      updatedAt: Date.now()
    };

    await fetch(`${FIREBASE_BASE}/current_track.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nowPayload)
    });

    // 2. Naya gaana ho toh Recent History (FIFO Stack) mein daalo
    if (currentKey !== lastTrackKey) {
      lastTrackKey = currentKey;
      const histRes = await fetch(`${FIREBASE_BASE}/recent_history.json`);
      let historyList = await histRes.json();
      if (!Array.isArray(historyList)) historyList = [];

      if (historyList.length === 0 || historyList[0].title !== track.title || historyList[0].artist !== track.artist) {
        if (historyList.length > 0) {
          historyList[0].endTime = Date.now();
        }
        historyList.unshift({
          title: track.title,
          artist: track.artist,
          art: art,
          startTime: Date.now(),
          endTime: Date.now()
        });
        if (historyList.length > 10) {
          historyList = historyList.slice(0, 10);
        }

        await
