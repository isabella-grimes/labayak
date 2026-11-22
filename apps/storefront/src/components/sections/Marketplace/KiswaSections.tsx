import Image from "next/image"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { getT } from "@/i18n/server"
import { IS_AGENTS_SITE, OTHER_SITE_URL } from "@/lib/site"

import kaabaNight from "@/assets/home/kaaba-night.webp"
import familyGold from "@/assets/home/family-gold.webp"
import maqamIbrahim from "@/assets/home/maqam-ibrahim.webp"
import madinah from "@/assets/home/madinah.webp"
import kaabaDoor from "@/assets/home/kaaba-door.webp"
import kiswaDoorArt from "@/assets/home/kiswa-door-art.webp"
import crowd from "@/assets/home/crowd.webp"

/*
 * The Kiswa home page: photographs in mihrab arches, a gold band of Kiswa
 * embroidery, the two Holy Mosques and the pilgrims along the foot of the page.
 *
 * Images are static imports, so Next serves each one as AVIF (or WebP) at the
 * width the screen needs, with a blurred preview while it loads and fixed
 * proportions (no layout shift). Only the hero arch loads eagerly.
 */

const QUALITY = 80

/** The two family photographs beside the hero text. */
export async function HeroArches() {
  const { t } = await getT()
  return (
    <div className="relative mx-auto h-[420px] w-[294px] sm:h-[520px] sm:w-[364px] lg:me-0 lg:h-[600px] lg:w-[420px]">
      <div className="labayak-arch border-gold absolute inset-0 overflow-hidden border-2 shadow-2xl">
        <Image
          src={kaabaNight}
          alt={t("mp.home.heroAlt")}
          fill
          preload
          fetchPriority="high"
          quality={QUALITY}
          sizes="(min-width: 1024px) 420px, (min-width: 640px) 364px, 294px"
          className="object-cover object-[center_42%]"
        />
      </div>
      <div className="labayak-arch border-gold absolute -start-28 bottom-6 hidden h-[280px] w-[196px] overflow-hidden border-2 shadow-xl sm:block xl:-start-44">
        <Image
          src={familyGold}
          alt={t("mp.home.heroAlt2")}
          fill
          quality={QUALITY}
          placeholder="blur"
          sizes="196px"
          className="object-cover"
        />
      </div>
    </div>
  )
}

/** A dark band of Kiswa embroidery with the site's promises in gold. */
export async function GoldBand() {
  const { t } = await getT()
  const k = IS_AGENTS_SITE ? "B2b" : "B2c"
  const items = [1, 2, 3, 4].map((i) => t(`mp.home.band${k}${i}`))
  return (
    <div className="relative overflow-hidden border-y-2 border-[#C9A24B] bg-[#121110]" data-testid="gold-band">
      <Image
        src={kiswaDoorArt}
        alt=""
        fill
        quality={60}
        sizes="100vw"
        className="object-cover opacity-20"
      />
      <ul className="container relative flex flex-wrap items-center justify-center gap-x-6 gap-y-2 py-5 text-center label-lg text-[#E8CF8E] lg:justify-between">
        {items.map((label, i) => (
          <li key={label} className="flex items-center gap-6">
            {i > 0 && <span aria-hidden="true" className="hidden text-xs lg:inline">◆</span>}
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PlaceCard({
  image,
  alt,
  arabic,
  name,
  text,
  href,
}: {
  image: typeof maqamIbrahim
  alt: string
  arabic: string
  name: string
  text: string
  href: string
}) {
  return (
    <LocalizedClientLink
      href={href}
      className="lift reveal group relative block min-h-[280px] overflow-hidden rounded-2xl border md:min-h-[400px]"
    >
      <Image
        src={image}
        alt={alt}
        fill
        quality={QUALITY}
        placeholder="blur"
        sizes="(min-width: 1440px) 680px, (min-width: 768px) 50vw, 100vw"
        className="object-cover"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-black/90 via-black/70 via-45% to-transparent to-90%"
      />
      <span className="relative block p-6 text-[#F4EFE6] md:p-9">
        <span lang="ar" className="label-lg block text-[#E8CF8E]">{arabic}</span>
        <span className="heading-xl mt-1 block">{name}</span>
        <span className="label-md mt-2 block max-w-sm text-[#F4EFE6]/85">{text}</span>
      </span>
    </LocalizedClientLink>
  )
}

/** Makkah and Madinah, each a full photograph. */
export async function HolyMosques() {
  const { t } = await getT()
  const href = IS_AGENTS_SITE ? "/hotels" : "/packages"
  return (
    <section className="container" aria-labelledby="holy-mosques" data-testid="holy-mosques">
      <h2 id="holy-mosques" className="heading-lg mb-6 text-primary">{t("mp.home.destTitle")}</h2>
      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <PlaceCard
          image={maqamIbrahim}
          alt={t("mp.home.makkahAlt")}
          arabic={t("mp.home.makkahAr")}
          name={t("mp.home.makkah")}
          text={t("mp.home.makkahText")}
          href={href}
        />
        <PlaceCard
          image={madinah}
          alt={t("mp.home.madinahAlt")}
          arabic={t("mp.home.madinahAr")}
          name={t("mp.home.madinah")}
          text={t("mp.home.madinahText")}
          href={href}
        />
      </div>
    </section>
  )
}

const Check = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gold shrink-0">
    <path d="M20 6 9 17l-5-5" />
  </svg>
)

/** For agencies: the gold door of the Kaaba beside the package builder pitch. */
export async function AgenciesInvite() {
  const { t } = await getT()
  const points = [1, 2, 3, 4].map((i) => t(`mp.home.agencyP${i}`))
  const cta = "rounded-sm bg-action px-6 py-3 label-md font-semibold text-action-on-primary hover:bg-action-hover"
  return (
    <section className="container grid items-center gap-10 lg:grid-cols-[420px_1fr] lg:gap-16" data-testid="agencies-invite">
      <div className="labayak-arch border-gold reveal relative mx-auto h-[420px] w-[276px] overflow-hidden border-2 shadow-2xl sm:h-[520px] sm:w-[342px] lg:h-[640px] lg:w-[420px]">
        <Image
          src={kaabaDoor}
          alt={t("mp.home.agencyAlt")}
          fill
          quality={QUALITY}
          placeholder="blur"
          sizes="(min-width: 1024px) 420px, (min-width: 640px) 342px, 276px"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col gap-5">
        <p lang="ar" className="heading-sm text-gold">{t("mp.home.agencyVerse")}</p>
        <h2 className="display-sm text-primary">{t(IS_AGENTS_SITE ? "mp.home.agencyTitleB2b" : "mp.home.agencyTitleB2c")}</h2>
        <p className="text-lg max-w-xl text-secondary">{t("mp.home.agencyText")}</p>
        <ul className="grid gap-3 text-primary sm:grid-cols-2">
          {points.map((p) => (
            <li key={p} className="label-md flex items-center gap-3"><Check />{p}</li>
          ))}
        </ul>
        <div>
          {IS_AGENTS_SITE ? (
            <LocalizedClientLink href="/agent/package" className={`${cta} inline-block`}>{t("mp.home.agencyCtaB2b")}</LocalizedClientLink>
          ) : OTHER_SITE_URL ? (
            <a href={OTHER_SITE_URL} className={`${cta} inline-block`}>{t("mp.home.agencyCtaB2c")}</a>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/** Pilgrims in ihram along the foot of the page, fading up out of the Kiswa. */
export function CrowdStrip() {
  return (
    <div aria-hidden="true" className="labayak-fade-top relative h-[180px] w-full overflow-hidden md:h-[300px]">
      <Image
        src={crowd}
        alt=""
        fill
        quality={QUALITY}
        sizes="100vw"
        className="object-cover object-[center_55%]"
      />
    </div>
  )
}
