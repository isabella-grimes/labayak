import Script from "next/script"
import { getPublicPlugins } from "@/lib/data/plugins"
import { PluginPageViews } from "./PluginPageViews"

// IDs come from the admin panel; keep them to safe characters before they go into a script.
const safe = (v: string) => v.replace(/[^A-Za-z0-9_-]/g, "")

/**
 * Analytics and live chat from Admin → Plugins. Every script loads with
 * `lazyOnload` (after the page is idle), so none of them affects LCP or the
 * Lighthouse budget.
 */
export async function PluginScripts() {
  const p = await getPublicPlugins()
  const ga = p.google_analytics && safe(p.google_analytics.measurement_id)
  const pixel = p.meta_pixel && safe(p.meta_pixel.pixel_id)
  const tawk = p.tawk && { property: safe(p.tawk.property_id), widget: safe(p.tawk.widget_id) }
  if (!ga && !pixel && !tawk) return null
  return (
    <>
      {ga ? (
        <>
          <Script id="ga4-src" src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="lazyOnload" />
          <Script id="ga4" strategy="lazyOnload">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}',{send_page_view:false});gtag('event','page_view');`}
          </Script>
        </>
      ) : null}
      {pixel ? (
        <Script id="meta-pixel" strategy="lazyOnload">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}
        </Script>
      ) : null}
      {tawk ? (
        <Script id="tawk" strategy="lazyOnload">
          {`var Tawk_API=Tawk_API||{},Tawk_LoadStart=new Date();(function(){var s1=document.createElement('script'),s0=document.getElementsByTagName('script')[0];s1.async=true;s1.src='https://embed.tawk.to/${tawk.property}/${tawk.widget}';s1.charset='UTF-8';s1.setAttribute('crossorigin','*');s0.parentNode.insertBefore(s1,s0);})();`}
        </Script>
      ) : null}
      {ga || pixel ? <PluginPageViews /> : null}
    </>
  )
}
