// name, latitude, longitude, time zone
export const IRAN = [
  ["Tehran", 35.69, 51.39], ["Ahvaz", 31.32, 48.67], ["Arak", 34.09, 49.7], ["Ardabil", 38.25, 48.29],
  ["Bandar Abbas", 27.19, 56.28], ["Birjand", 32.87, 59.22], ["Bojnord", 37.47, 57.33], ["Bushehr", 28.97, 50.84],
  ["Gorgan", 36.84, 54.44], ["Hamedan", 34.8, 48.52], ["Ilam", 33.64, 46.42], ["Isfahan", 32.65, 51.67],
  ["Karaj", 35.83, 50.99], ["Kashan", 33.98, 51.44], ["Kerman", 30.28, 57.08], ["Kermanshah", 34.31, 47.07],
  ["Khorramabad", 33.49, 48.36], ["Kish", 26.54, 53.98], ["Mashhad", 36.3, 59.6], ["Qazvin", 36.28, 50.0],
  ["Qom", 34.64, 50.88], ["Rasht", 37.28, 49.58], ["Sanandaj", 35.31, 47.0], ["Sari", 36.56, 53.06],
  ["Semnan", 35.58, 53.39], ["Shahrekord", 32.33, 50.86], ["Shiraz", 29.59, 52.58], ["Tabriz", 38.08, 46.29],
  ["Urmia", 37.55, 45.07], ["Yasuj", 30.67, 51.59], ["Yazd", 31.9, 54.37], ["Zahedan", 29.5, 60.86], ["Zanjan", 36.67, 48.48],
].map(([name, lat, lng]) => ({ name, lat, lng, zone: "Asia/Tehran" }));

export const WORLD = [
  ["Amsterdam", 52.37, 4.9, "Europe/Amsterdam"], ["Ankara", 39.93, 32.86, "Europe/Istanbul"], ["Athens", 37.98, 23.73, "Europe/Athens"],
  ["Auckland", -36.85, 174.76, "Pacific/Auckland"], ["Baghdad", 33.31, 44.36, "Asia/Baghdad"], ["Baku", 40.41, 49.87, "Asia/Baku"],
  ["Bangkok", 13.76, 100.5, "Asia/Bangkok"], ["Beijing", 39.9, 116.41, "Asia/Shanghai"], ["Berlin", 52.52, 13.41, "Europe/Berlin"],
  ["Cairo", 30.04, 31.24, "Africa/Cairo"], ["Chicago", 41.88, -87.63, "America/Chicago"], ["Delhi", 28.61, 77.21, "Asia/Kolkata"],
  ["Doha", 25.29, 51.53, "Asia/Qatar"], ["Dubai", 25.2, 55.27, "Asia/Dubai"], ["Dushanbe", 38.56, 68.79, "Asia/Dushanbe"],
  ["Istanbul", 41.01, 28.98, "Europe/Istanbul"], ["Jakarta", -6.21, 106.85, "Asia/Jakarta"], ["Kabul", 34.56, 69.21, "Asia/Kabul"],
  ["Karachi", 24.86, 67.0, "Asia/Karachi"], ["Kuala Lumpur", 3.14, 101.69, "Asia/Kuala_Lumpur"], ["Lagos", 6.52, 3.38, "Africa/Lagos"],
  ["London", 51.51, -0.13, "Europe/London"], ["Los Angeles", 34.05, -118.24, "America/Los_Angeles"], ["Madrid", 40.42, -3.7, "Europe/Madrid"],
  ["Melbourne", -37.81, 144.96, "Australia/Melbourne"], ["Mexico City", 19.43, -99.13, "America/Mexico_City"], ["Moscow", 55.76, 37.62, "Europe/Moscow"],
  ["Nairobi", -1.29, 36.82, "Africa/Nairobi"], ["New York", 40.71, -74.01, "America/New_York"], ["Paris", 48.86, 2.35, "Europe/Paris"],
  ["Rome", 41.9, 12.5, "Europe/Rome"], ["São Paulo", -23.55, -46.63, "America/Sao_Paulo"], ["Seoul", 37.57, 126.98, "Asia/Seoul"],
  ["Singapore", 1.35, 103.82, "Asia/Singapore"], ["Stockholm", 59.33, 18.07, "Europe/Stockholm"], ["Sydney", -33.87, 151.21, "Australia/Sydney"],
  ["Tashkent", 41.3, 69.24, "Asia/Tashkent"], ["Tbilisi", 41.72, 44.79, "Asia/Tbilisi"], ["Tokyo", 35.68, 139.69, "Asia/Tokyo"],
  ["Toronto", 43.65, -79.38, "America/Toronto"], ["Vancouver", 49.28, -123.12, "America/Vancouver"], ["Vienna", 48.21, 16.37, "Europe/Vienna"],
  ["Yerevan", 40.18, 44.51, "Asia/Yerevan"], ["Zurich", 47.38, 8.54, "Europe/Zurich"],
].map(([name, lat, lng, zone]) => ({ name, lat, lng, zone }));

// A sensible starting city from the computer's time zone; the person can change it in Settings.
export function guessCity() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { name, lat, lng } = [...IRAN, ...WORLD].find((city) => city.zone === zone) ?? IRAN[0];
  return { name, lat, lng };
}
