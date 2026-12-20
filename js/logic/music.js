// Convierte un link de Spotify o YouTube en un embed seguro (solo IDs validados; nunca la URL cruda).
const SP = /^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|track|artist|episode|show)\/([A-Za-z0-9]{10,40})(?:[/?#]|$)/;
const YT_ID = '([A-Za-z0-9_-]{11})';
const YT = [
  new RegExp(`^(?:https?:\\/\\/)?(?:www\\.|m\\.|music\\.)?youtube\\.com\\/watch\\?(?:[^#]*&)?v=${YT_ID}(?:[&#]|$)`),
  new RegExp(`^(?:https?:\\/\\/)?youtu\\.be\\/${YT_ID}(?:[?#]|$)`),
  new RegExp(`^(?:https?:\\/\\/)?(?:www\\.|m\\.)?youtube\\.com\\/(?:shorts|embed|live)\\/${YT_ID}(?:[?#/]|$)`),
];
const YT_LIST = /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?youtube\.com\/playlist\?(?:[^#]*&)?list=([A-Za-z0-9_-]{10,64})(?:[&#]|$)/;

export function parseMusic(input) {
  const s = String(input ?? '').trim();
  if (!s) return null;
  let m = s.match(SP);
  if (m) return { kind: 'spotify', embed: `https://open.spotify.com/embed/${m[1]}/${m[2]}` };
  m = s.match(YT_LIST);
  if (m) return { kind: 'youtube', embed: `https://www.youtube-nocookie.com/embed/videoseries?list=${m[1]}&loop=1` };
  for (const re of YT) {
    m = s.match(re);
    if (m) return { kind: 'youtube', embed: `https://www.youtube-nocookie.com/embed/${m[1]}?loop=1&playlist=${m[1]}` };
  }
  return null;
}
