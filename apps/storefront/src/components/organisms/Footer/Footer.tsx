import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import footerLinks from "@/data/footerLinks"
import { getT } from "@/i18n/server"

const testId = (label: string) =>
  `footer-link-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`

export async function Footer() {
  const { t } = await getT()

  return (
    <footer className="labayak-footer container" data-testid="footer">
      <div className="grid grid-cols-1 lg:grid-cols-3">
        <div className="p-6 border rounded-sm" data-testid="footer-customer-services">
          <h2 className="heading-sm text-primary mb-3 uppercase">
            {t("mp.footer.marketplace")}
          </h2>
          <nav className="space-y-3" aria-label={t("mp.footer.marketplace")}>
            {footerLinks.customerServices.map(({ label, path }) => (
              <LocalizedClientLink
                key={label}
                href={path}
                className="block label-md"
                data-testid={testId(label)}
              >
                {t(label)}
              </LocalizedClientLink>
            ))}
          </nav>
        </div>

        <div className="p-6 border rounded-sm" data-testid="footer-about">
          <h2 className="heading-sm text-primary mb-3 uppercase">{t("footer.about")}</h2>
          <nav className="space-y-3" aria-label={t("footer.about")}>
            {footerLinks.about.map(({ label, path }) => (
              <LocalizedClientLink
                key={label}
                href={path}
                className="block label-md"
                data-testid={testId(label)}
              >
                {t(label)}
              </LocalizedClientLink>
            ))}
          </nav>
        </div>

        <div className="p-6 border rounded-sm" data-testid="footer-connect">
          <h2 className="heading-sm text-primary mb-3 uppercase">{t("footer.connect")}</h2>
          <nav className="space-y-3" aria-label={t("footer.connect")}>
            {footerLinks.connect.map(({ label, path }) => (
              <a
                aria-label={label}
                title={label}
                key={label}
                href={path}
                className="block label-md"
                target="_blank"
                rel="noopener noreferrer"
                data-testid={testId(label)}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </div>

      <div className="py-6 border rounded-sm" data-testid="footer-copyright">
        <p className="text-md text-secondary text-center">© 2026 {t("footer.rights")}</p>
        <p
          className="label-sm text-secondary text-center mt-1"
          data-testid="footer-powered-by"
        >
          {t("footer.poweredBy")}
        </p>
      </div>
    </footer>
  )
}
