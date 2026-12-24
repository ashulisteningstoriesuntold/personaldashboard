// Melbourne's weather for the greeting widget, from Open-Meteo (free, no key, no personal data sent).
import { $ } from './brand-widgets.js';
const URL_ = 'https://api.open-meteo.com/v1/forecast?latitude=-37.8136&longitude=144.9631&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Australia%2FMelbourne&forecast_days=1';
const HOUR = 36e5, KEPT = 'lsu-weather';
const SUN = '<circle cx="20" cy="20" r="7"/><path d="M20 5v4M20 31v4M5 20h4M31 20h4M9.4 9.4l2.8 2.8M27.8 27.8l2.8 2.8M9.4 30.6l2.8-2.8M27.8 12.2l2.8-2.8"/>';
const MOON = '<path d="M31 24A13 13 0 1 1 17 8a10 10 0 0 0 14 16z"/>';
const cloud = (extra, y = 0) => `<path transform="translate(0 ${y})" d="M12 28a6 6 0 0 1 0-12 9 9 0 0 1 17-1 6.5 6.5 0 0 1 0 13z"/>${extra}`;
// WMO weather codes, grouped into the words you would say out loud
const KINDS = [
  [[0], 'Clear', null], [[1], 'Mostly clear', null], [[2], 'Partly cloudy', cloud('')], [[3], 'Cloudy', cloud('')],
  [[45, 48], 'Foggy', cloud('<path d="M10 31h20M14 36h12"/>', -4)],
  [[51, 53, 55, 56, 57], 'Drizzle', cloud('<path d="M15 30v2M20 32v2M25 30v2"/>', -4)],
  [[61, 63, 65, 66, 67], 'Rain', cloud('<path d="M15 29l-2 6M21 29l-2 6M27 29l-2 6"/>', -4)],
  [[71, 73, 75, 77, 85, 86], 'Snow', cloud('<path d="M14 32h.1M20 35h.1M26 32h.1"/>', -4)],
  [[80, 81, 82], 'Showers', cloud('<path d="M15 29l-2 6M21 29l-2 6M27 29l-2 6"/>', -4)],
  [[95, 96, 97, 99], 'Thunderstorm', cloud('<path d="M21 26l-4 6h5l-3 5"/>', -4)],
];
let last = 0, retry;
function show({ current: c, daily: d }, at) {
  const kind = KINDS.find(k => k[0].includes(c.weather_code)), t = Math.round(c.temperature_2m);
  if (!kind || !Number.isFinite(t)) throw new Error('unexpected answer');
  const rain = d.precipitation_probability_max[0];
  $('wicon').innerHTML = kind[2] || (c.is_day ? SUN : MOON);
  $('wtemp').textContent = `${t}°`;
  $('wsay').textContent = kind[1];
  const lines = [['Highest', `${Math.round(d.temperature_2m_max[0])}°`], ['Lowest', `${Math.round(d.temperature_2m_min[0])}°`], ['Rain', rain == null ? 'No forecast' : `${rain}% chance`]];
  $('wlines').innerHTML = lines.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('weather').hidden = false;
  last = at;
}
async function load() {
  try {
    const r = await fetch(URL_, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(r.status);
    const data = await r.json();
    show(data, Date.now());
    try { localStorage.setItem(KEPT, JSON.stringify({ at: last, data })); } catch {}
  } catch {
    // offline or service busy: keep a reading for up to three hours, then hide it, and try again in a minute
    if (Date.now() - last > 3 * HOUR) $('weather').hidden = true;
    clearTimeout(retry);
    retry = setTimeout(load, 60000);
  }
}
export function startWeather() {
  try { // show the last reading straight away, and only ask again when it is half an hour old
    const kept = JSON.parse(localStorage.getItem(KEPT));
    if (Date.now() - kept.at < 3 * HOUR) show(kept.data, kept.at);
  } catch {}
  if (Date.now() - last > HOUR / 2) load();
  setInterval(load, HOUR / 2);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > HOUR / 2) load(); });
}
