import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  PROVIDER_CATALOG_MODULE,
  ProviderCatalogModuleService,
  ServiceTypeField,
} from "../modules/provider-catalog"

/**
 * Starter service types and the Labayak-managed Umrah visa companies.
 * Safe to run more than once: existing records are left as they are.
 *
 *   bunx medusa exec ./src/scripts/seed-provider-catalog.ts
 */
const CITY: ServiceTypeField = {
  key: "city",
  label: "City",
  label_ar: "المدينة",
  type: "select",
  required: true,
  options: [
    { value: "makkah", label: "Makkah", label_ar: "مكة المكرمة" },
    { value: "madinah", label: "Madinah", label_ar: "المدينة المنورة" },
    { value: "both", label: "Makkah & Madinah", label_ar: "مكة والمدينة" },
  ],
}

export const DEFAULT_SERVICE_TYPES = [
  {
    handle: "visa",
    name: "Visa",
    name_ar: "التأشيرات",
    description: "Umrah, tourist and business visit visas.",
    description_ar: "تأشيرات العمرة والسياحة والزيارة التجارية.",
    icon: "passport",
    rank: 1,
    pricing_units: ["per_person"],
    fields: [
      {
        key: "visa_kind",
        label: "Visa type",
        label_ar: "نوع التأشيرة",
        type: "select",
        required: true,
        options: [
          { value: "umrah", label: "Umrah", label_ar: "عمرة" },
          { value: "tourist", label: "Tourist", label_ar: "سياحية" },
          { value: "business_visit", label: "Business visit", label_ar: "زيارة تجارية" },
        ],
      },
      { key: "processing_days", label: "Processing time (days)", label_ar: "مدة الإصدار (أيام)", type: "number" },
      { key: "validity_days", label: "Stay allowed (days)", label_ar: "مدة الإقامة المسموحة (أيام)", type: "number" },
    ],
  },
  {
    handle: "transport",
    name: "Transport",
    name_ar: "النقل",
    description: "Airport transfers, intercity and ziyarah transport.",
    description_ar: "النقل من وإلى المطار وبين المدن وللزيارات.",
    icon: "bus",
    rank: 3,
    pricing_units: ["per_vehicle", "per_trip", "per_person"],
    fields: [
      {
        key: "vehicle_type",
        label: "Vehicle",
        label_ar: "نوع المركبة",
        type: "select",
        required: true,
        options: [
          { value: "sedan", label: "Sedan (3 pax)", label_ar: "سيدان (3 ركاب)" },
          { value: "suv", label: "GMC / SUV (6 pax)", label_ar: "جمس / دفع رباعي (6 ركاب)" },
          { value: "van", label: "Hiace van (10 pax)", label_ar: "هايس (10 ركاب)" },
          { value: "coaster", label: "Coaster (22 pax)", label_ar: "كوستر (22 راكباً)" },
          { value: "bus", label: "Bus (45 pax)", label_ar: "حافلة (45 راكباً)" },
        ],
      },
      {
        key: "route",
        label: "Route",
        label_ar: "المسار",
        type: "select",
        required: true,
        options: [
          { value: "jed_makkah", label: "Jeddah airport → Makkah", label_ar: "مطار جدة ← مكة" },
          { value: "makkah_madinah", label: "Makkah → Madinah", label_ar: "مكة ← المدينة" },
          { value: "madinah_med", label: "Madinah → Madinah airport", label_ar: "المدينة ← مطار المدينة" },
          { value: "med_madinah", label: "Madinah airport → Madinah", label_ar: "مطار المدينة ← المدينة" },
          { value: "makkah_jed", label: "Makkah → Jeddah airport", label_ar: "مكة ← مطار جدة" },
          { value: "full_trip", label: "Full trip package", label_ar: "باقة الرحلة كاملة" },
        ],
      },
      { key: "capacity", label: "Seats", label_ar: "عدد المقاعد", type: "number" },
    ],
  },
  {
    handle: "catering",
    name: "Catering",
    name_ar: "الإعاشة",
    description: "Group meals in Makkah and Madinah.",
    description_ar: "وجبات المجموعات في مكة والمدينة.",
    icon: "utensils",
    rank: 4,
    pricing_units: ["per_person", "per_meal", "per_day"],
    fields: [
      CITY,
      {
        key: "meal_plan",
        label: "Meal plan",
        label_ar: "خطة الوجبات",
        type: "select",
        required: true,
        options: [
          { value: "breakfast", label: "Breakfast", label_ar: "إفطار" },
          { value: "half_board", label: "Breakfast + dinner", label_ar: "إفطار + عشاء" },
          { value: "full_board", label: "Three meals", label_ar: "ثلاث وجبات" },
        ],
      },
      {
        key: "cuisine",
        label: "Cuisine",
        label_ar: "نوع المطبخ",
        type: "select",
        options: [
          { value: "arabic", label: "Arabic", label_ar: "عربي" },
          { value: "south_asian", label: "Indian / Pakistani", label_ar: "هندي / باكستاني" },
          { value: "south_east_asian", label: "Indonesian / Malaysian", label_ar: "إندونيسي / ماليزي" },
          { value: "turkish", label: "Turkish", label_ar: "تركي" },
          { value: "african", label: "African", label_ar: "أفريقي" },
          { value: "international", label: "International", label_ar: "عالمي" },
        ],
      },
    ],
  },
  {
    handle: "ziyarah",
    name: "Ziyarah tours",
    name_ar: "جولات الزيارة",
    description: "Guided tours of historic sites in Makkah and Madinah.",
    description_ar: "جولات مع مرشد للمواقع التاريخية في مكة والمدينة.",
    icon: "map",
    rank: 5,
    pricing_units: ["per_person", "per_group"],
    fields: [
      CITY,
      { key: "duration_hours", label: "Duration (hours)", label_ar: "المدة (ساعات)", type: "number" },
      {
        key: "guide_language",
        label: "Guide language",
        label_ar: "لغة المرشد",
        type: "select",
        options: [
          { value: "ar", label: "Arabic", label_ar: "العربية" },
          { value: "en", label: "English", label_ar: "الإنجليزية" },
          { value: "ur", label: "Urdu", label_ar: "الأردية" },
          { value: "id", label: "Indonesian", label_ar: "الإندونيسية" },
          { value: "tr", label: "Turkish", label_ar: "التركية" },
        ],
      },
    ],
  },
  {
    handle: "mutawwif",
    name: "Mutawwif (guide)",
    name_ar: "مطوّف (مرشد)",
    description: "Licensed guides who accompany groups through the Umrah rituals.",
    description_ar: "مرشدون مرخصون يرافقون المجموعات في مناسك العمرة.",
    icon: "user",
    rank: 6,
    pricing_units: ["per_group", "per_day", "per_person"],
    fields: [
      CITY,
      { key: "guide_language", label: "Guide language", label_ar: "لغة المرشد", type: "text" },
      { key: "group_size", label: "Largest group size", label_ar: "أقصى حجم للمجموعة", type: "number" },
    ],
  },
  {
    handle: "handling",
    name: "Handling",
    name_ar: "خدمات الاستقبال والمناولة",
    description: "Airport meet-and-assist, luggage and group ground handling.",
    description_ar: "الاستقبال في المطار والمساعدة ونقل الأمتعة وخدمات المجموعات الأرضية.",
    icon: "briefcase",
    rank: 7,
    pricing_units: ["per_person", "per_group", "per_trip"],
    fields: [
      { key: "location", label: "Airport or location", label_ar: "المطار أو الموقع", type: "text" },
    ],
  },
  {
    handle: "hotel",
    name: "Hotels (direct contracts)",
    name_ar: "الفنادق (عقود مباشرة)",
    description: "Rooms from hotels and hotel agents with their own contracts.",
    description_ar: "غرف من الفنادق ووكلاء الفنادق بعقودهم المباشرة.",
    icon: "building",
    rank: 2,
    pricing_units: ["per_night"],
    fields: [
      CITY,
      { key: "stars", label: "Stars", label_ar: "النجوم", type: "number" },
      { key: "distance_m", label: "Distance to the Haram (m)", label_ar: "المسافة إلى الحرم (م)", type: "number" },
      {
        key: "room_type",
        label: "Room type",
        label_ar: "نوع الغرفة",
        type: "select",
        required: true,
        options: [
          { value: "double", label: "Double", label_ar: "ثنائية" },
          { value: "triple", label: "Triple", label_ar: "ثلاثية" },
          { value: "quad", label: "Quad", label_ar: "رباعية" },
          { value: "quint", label: "Quint", label_ar: "خماسية" },
        ],
      },
    ],
  },
]

/** Umrah companies listed on umrah.nusuk.sa/ServiceProviders (Nov 2026). */
export const NUSUK_UMRAH_COMPANIES = [
  "SAUDIA UMRAH AND HAJJ",
  "Qafilat Altawhid International Group",
  "Bawabat Alsafar Company for Umrah Services",
  "BASMA EMAAR GROUP",
  "Dar Al Taqwa Company",
  "Manasek El Fadeila for Umrah Service",
  "Midaa Company For Umrah Services",
  "OPPORTUNITIES MECCA LTD",
  "Sulaiman Al-Olayan Trading Company",
  "Sadeem Company for Umrah Services",
  "LEAN UMRAH SERVICES",
  "Nasaem AlHijaz International Company For Umrah",
  "Golden Service Agency for Umrah Services",
  "Alfayzeen Aloula for umrah Services Company",
  "Bluenight umrah services",
  "Abdulhamid Ahmad Sacor For Umrah",
  "ALYAMAMA ALMUSSANDAH FOR UMRAH SERVICES",
  "Almanar for hajj and umrah Co",
  "MAATHER ALDIYAFA FOR UMRAH SERVICES",
  "Mawakeb For Umrah Service",
  "HUDA ELHIJAZ FOR UMARH SERVICES",
  "Maad AlMasiyah Limited Co",
  "HUSSAIN MOHAMMED HIJAZI FOR UMRAH SERVICES",
  "MAHATTAT ALALAM CO FORUMRAHSRV",
  "Eid Abdulaziz Alakluok Company For Umrah&Visiting",
  "Nouran For Umrah Services",
  "Elham Nasser abu Sarhad",
  "DALEEL ALMAALEM FOR UMRA SERVICES",
  "abdelrazak badi alkatbi Company Holding",
  "AWTAD MAKKAH FOR UMRAH",
  "Afaq Al Mutamayza for Umrah Services Company",
  "THAMER AL SWAT FOR UMRAH",
  "ZEWAR ALMASHAER FOR UMRAH SERVICES",
  "AL RAKB ALMUMAIZ FOR UMRAH SERVICE",
  "AlMamorah intl Group for Umrah Services",
  "Mozn Snood for Umrah Services",
  "Mecca Rehab",
  "Tareeq Almashair For Umrah Servies",
  "ALAKHDR AKHWAN COMPANY FOR UMRAH SERVICES",
  "IRAM COMPANY FOR UMRAH SERVICES",
  "Deyaar Makkah Travel And Tours Co",
  "Mazaya Company For Umrah Services",
  "Z COMPANY FOR UMRAH SERVICES",
  "ALSHARIA COMPANY FOR UMRAH SERVICES",
  "manasik alzuwar Company For Umrah Services",
  "Najmat alalyan almutahida Company Ltd",
  "Siyaha lilssafar wa alsiyaha sharikat dhat almasuuliyya almuaddada min Company",
  "DIYAFA HIJAZ FOR UMRAH SERVICES",
  "Global Club Company for Umrah Services",
]

export default async function seedProviderCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const svc: ProviderCatalogModuleService = container.resolve(PROVIDER_CATALOG_MODULE)

  const existing = await svc.listServiceTypes({}, { take: 500 })
  const byHandle = new Map(existing.map((t) => [t.handle, t]))
  // Each type belongs to a department (seeded by the provider-catalog migration).
  const DEPARTMENT_OF: Record<string, string> = {
    visa: "visa", hotel: "hotel", transport: "transport", catering: "catering",
    ziyarah: "ziyarat", mutawwif: "ziyarat", handling: "other",
  }
  for (const t of DEFAULT_SERVICE_TYPES) {
    if (!byHandle.has(t.handle)) {
      const created = await svc.createServiceTypes({ ...t, department: DEPARTMENT_OF[t.handle] ?? "other" } as any)
      byHandle.set(t.handle, created)
      logger.info(`Service type created: ${t.name}`)
    }
  }

  const visa = byHandle.get("visa")!
  const managed = await svc.listServiceListings(
    { service_type_id: visa.id, managed: true },
    { take: 500 }
  )
  const have = new Set(managed.map((l) => l.provider_name))
  const missing = NUSUK_UMRAH_COMPANIES.filter((n) => !have.has(n))
  if (missing.length) {
    await svc.createServiceListings(
      missing.map((name) => ({
        service_type_id: visa.id,
        managed: true,
        provider_name: name,
        title: "Umrah visa",
        title_ar: "تأشيرة عمرة",
        description: "Processed by Labayak through this licensed Umrah company.",
        description_ar: "تُصدر عن طريق لبيك من خلال شركة العمرة المرخصة هذه.",
        details: { visa_kind: "umrah" },
        // No fee yet: agencies don't see a company until the admin sets one.
        fee: null,
        pricing_unit: "per_person",
        status: "approved",
        is_active: true,
      })) as any
    )
    logger.info(`Added ${missing.length} Labayak-managed Umrah visa companies (set their fees in Admin → Services)`)
  }
}
