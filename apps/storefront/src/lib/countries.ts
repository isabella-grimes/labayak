/** Countries pilgrims commonly travel from (ISO-2, lower case), with Arabic names. */
export const COUNTRIES: { code: string; en: string; ar: string }[] = [
  { code: "sa", en: "Saudi Arabia", ar: "السعودية" },
  { code: "pk", en: "Pakistan", ar: "باكستان" },
  { code: "id", en: "Indonesia", ar: "إندونيسيا" },
  { code: "in", en: "India", ar: "الهند" },
  { code: "bd", en: "Bangladesh", ar: "بنغلاديش" },
  { code: "eg", en: "Egypt", ar: "مصر" },
  { code: "tr", en: "Türkiye", ar: "تركيا" },
  { code: "my", en: "Malaysia", ar: "ماليزيا" },
  { code: "ng", en: "Nigeria", ar: "نيجيريا" },
  { code: "dz", en: "Algeria", ar: "الجزائر" },
  { code: "ma", en: "Morocco", ar: "المغرب" },
  { code: "iq", en: "Iraq", ar: "العراق" },
  { code: "jo", en: "Jordan", ar: "الأردن" },
  { code: "ae", en: "United Arab Emirates", ar: "الإمارات" },
  { code: "kw", en: "Kuwait", ar: "الكويت" },
  { code: "qa", en: "Qatar", ar: "قطر" },
  { code: "bh", en: "Bahrain", ar: "البحرين" },
  { code: "om", en: "Oman", ar: "عُمان" },
  { code: "ye", en: "Yemen", ar: "اليمن" },
  { code: "sd", en: "Sudan", ar: "السودان" },
  { code: "tn", en: "Tunisia", ar: "تونس" },
  { code: "ly", en: "Libya", ar: "ليبيا" },
  { code: "sy", en: "Syria", ar: "سوريا" },
  { code: "lb", en: "Lebanon", ar: "لبنان" },
  { code: "ps", en: "Palestine", ar: "فلسطين" },
  { code: "af", en: "Afghanistan", ar: "أفغانستان" },
  { code: "ir", en: "Iran", ar: "إيران" },
  { code: "uz", en: "Uzbekistan", ar: "أوزبكستان" },
  { code: "kz", en: "Kazakhstan", ar: "كازاخستان" },
  { code: "gb", en: "United Kingdom", ar: "المملكة المتحدة" },
  { code: "fr", en: "France", ar: "فرنسا" },
  { code: "de", en: "Germany", ar: "ألمانيا" },
  { code: "us", en: "United States", ar: "الولايات المتحدة" },
  { code: "ca", en: "Canada", ar: "كندا" },
  { code: "za", en: "South Africa", ar: "جنوب أفريقيا" },
  { code: "sn", en: "Senegal", ar: "السنغال" },
  { code: "so", en: "Somalia", ar: "الصومال" },
  { code: "lk", en: "Sri Lanka", ar: "سريلانكا" },
  { code: "sg", en: "Singapore", ar: "سنغافورة" },
  { code: "ph", en: "Philippines", ar: "الفلبين" },
]

export const countryName = (code: string | null | undefined, lang: string) => {
  const c = COUNTRIES.find((x) => x.code === (code ?? "").toLowerCase())
  return c ? (lang === "ar" ? c.ar : c.en) : (code ?? "").toUpperCase()
}

/** Airports agencies search most (IATA code, city). Any other code can be typed. */
export const AIRPORTS: [string, string][] = [
  ["JED", "Jeddah"], ["MED", "Madinah"], ["RUH", "Riyadh"], ["DMM", "Dammam"], ["TIF", "Taif"],
  ["LHE", "Lahore"], ["KHI", "Karachi"], ["ISB", "Islamabad"], ["CGK", "Jakarta"], ["SUB", "Surabaya"],
  ["DEL", "Delhi"], ["BOM", "Mumbai"], ["HYD", "Hyderabad"], ["DAC", "Dhaka"], ["CAI", "Cairo"],
  ["IST", "Istanbul"], ["KUL", "Kuala Lumpur"], ["LOS", "Lagos"], ["KAN", "Kano"], ["ALG", "Algiers"],
  ["CMN", "Casablanca"], ["AMM", "Amman"], ["BGW", "Baghdad"], ["DXB", "Dubai"], ["KWI", "Kuwait"],
  ["DOH", "Doha"], ["LHR", "London"], ["CDG", "Paris"], ["JFK", "New York"], ["TUN", "Tunis"],
]
