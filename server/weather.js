// Погода по региону аккаунта (Open-Meteo, без API-ключа) с кешем и офлайн-оценкой.

const cache = new Map(); // "lat,lon" -> { data, expires }
const CACHE_MS = 15 * 60_000;

const WMO = {
  0: ['ясно', '☀️'], 1: ['преимущественно ясно', '🌤️'], 2: ['переменная облачность', '⛅'],
  3: ['пасмурно', '☁️'], 45: ['туман', '🌫️'], 48: ['изморозь', '🌫️'],
  51: ['морось', '🌦️'], 53: ['морось', '🌦️'], 55: ['сильная морось', '🌧️'],
  56: ['ледяная морось', '🌧️'], 57: ['ледяная морось', '🌧️'],
  61: ['небольшой дождь', '🌧️'], 63: ['дождь', '🌧️'], 65: ['сильный дождь', '🌧️'],
  66: ['ледяной дождь', '🌧️'], 67: ['ледяной дождь', '🌧️'],
  71: ['небольшой снег', '🌨️'], 73: ['снег', '❄️'], 75: ['сильный снег', '❄️'], 77: ['снежные зёрна', '🌨️'],
  80: ['ливень', '🌦️'], 81: ['ливень', '🌧️'], 82: ['сильный ливень', '⛈️'],
  85: ['снегопад', '❄️'], 86: ['сильный снегопад', '❄️'],
  95: ['гроза', '⛈️'], 96: ['гроза с градом', '⛈️'], 99: ['сильная гроза', '⛈️'],
};

function windDirection(deg) {
  const dirs = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
  return dirs[Math.round(deg / 45) % 8];
}

function seasonalEstimate(lat, date = new Date()) {
  // Грубая климатическая норма, если нет связи с Open-Meteo
  const month = date.getMonth(); // 0..11
  const northFactor = Math.max(0, (lat - 45) / 25);
  const base = [ -8, -7, -1, 6, 13, 18, 21, 19, 13, 6, -1, -6 ][month];
  return Math.round(base - northFactor * 6);
}

function estimate(lat, lon, city, region) {
  const currentTemp = seasonalEstimate(lat);
  return {
    temperature: currentTemp,
    apparent: currentTemp - 2,
    humidity: 70,
    wind: 3,
    wind_dir: 'ЮЗ',
    condition: 'по климатической норме',
    emoji: currentTemp <= 0 ? '❄️' : currentTemp <= 10 ? '🌥️' : '☀️',
    daily: [],
    city, region,
    source: 'estimated',
  };
}

export async function getWeather({ latitude, longitude, city = 'Москва', region = 'Россия' }) {
  const lat = Number(latitude) || 55.7558;
  const lon = Number(longitude) || 37.6173;
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return { ...cached.data, city, region };

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lon));
  url.searchParams.set('current', 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m');
  url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,weather_code');
  url.searchParams.set('forecast_days', '3');
  url.searchParams.set('timezone', 'auto');

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const json = await res.json();
    const cur = json.current || {};
    const [cond, emoji] = WMO[cur.weather_code] || ['переменная погода', '🌤️'];
    const data = {
      temperature: Math.round(cur.temperature_2m ?? 0),
      apparent: Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
      humidity: Math.round(cur.relative_humidity_2m ?? 0),
      wind: Math.round((cur.wind_speed_10m ?? 0) * 10) / 10,
      wind_dir: windDirection(cur.wind_direction_10m ?? 0),
      condition: cond,
      emoji,
      daily: (json.daily?.time || []).map((date, i) => ({
        date,
        max: Math.round(json.daily.temperature_2m_max?.[i] ?? 0),
        min: Math.round(json.daily.temperature_2m_min?.[i] ?? 0),
        emoji: WMO[json.daily.weather_code?.[i]]?.[1] || '🌤️',
      })),
      city, region,
      source: 'live',
    };
    cache.set(key, { data, expires: Date.now() + CACHE_MS });
    return data;
  } catch {
    return estimate(lat, lon, city, region);
  }
}

export function formatWeather(w, { detailed = true } = {}) {
  if (!w) return 'Не удалось получить погоду.';
  const tempWord = (n) => (n > 0 ? `+${n}` : String(n));
  const head = `${w.emoji} Погода в ${w.city} (${w.region}): ${tempWord(w.temperature)}°C, ${w.condition}.`;
  if (!detailed) return head;
  const lines = [
    head,
    `Ощущается как ${tempWord(w.apparent)}°C · влажность ${w.humidity}% · ветер ${w.wind} м/с (${w.wind_dir})`,
  ];
  if (w.daily.length) {
    lines.push('Ближайшие дни: ' + w.daily.map((d) => {
      const dt = new Date(d.date + 'T12:00:00');
      const day = dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
      return `${day} ${d.emoji} ${tempWord(d.min)}…${tempWord(d.max)}°`;
    }).join(' · '));
  }
  if (w.source === 'estimated') lines.push('(пока нет связи с погодным сервисом — показана климатическая норма)');
  return lines.join('\n');
}
