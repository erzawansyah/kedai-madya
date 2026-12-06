import type { Settings } from "./registry";

/** Fallback settings; the seed writes the same values into the `settings` table. */
export const DEFAULT_SETTINGS: Settings = {
  site: {
    name: "Kedai Madya",
    tagline: "Ngopi dan madhang santai di Tegalgondo, Batu mepet Malang",
    description: "Kedai Madya, tempat ngopi dan madhang santai di Tegalgondo, Batu mepet Malang. Kopi tubruk mulai Rp7.000, rak buku di atas pintu, remi tiap malam.",
    address: "Jl. Raya Tegalgondo No.101, Pendem, Junrejo, Kota Batu",
    district: "Tegalgondo, Junrejo, Kota Batu",
    mapsUrl: "https://maps.app.goo.gl/gNedP7xonu6LK4cD8",
    routeUrl: "https://www.google.com/maps/dir/?api=1&destination=-7.9071856,112.5852537",
    lat: -7.9071856,
    lng: 112.5852537,
    instagram: "kedaimadya",
    whatsapp: "6285124324436",
    studioCredit: "Ngorbit Digital Partner",
  },
  hours: { open: "08:00", close: "22:00", days: "Tiap hari", closedDays: [], timezone: "Asia/Jakarta", note: null },
  rating: { score: 5, count: 11, source: "Google" },
  links: { katalogLama: "https://katalog-buku-bermadya.lovable.app/", remi: "https://remi-madya.likrea.biz.id/", shopee: "https://shopee.co.id/lilyawindi" },
};
