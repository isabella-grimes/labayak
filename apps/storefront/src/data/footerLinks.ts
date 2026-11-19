import { IS_AGENTS_SITE } from '@/lib/site';

// Labels are dictionary keys (see src/i18n/dictionaries).
// The first column follows the site: customer links on the public site,
// the agency's own pages on the agents site.
const links = {
  customerServices: IS_AGENTS_SITE
    ? [
        { label: 'ag.nav', path: '/agent/dashboard' },
        { label: 'pk.nav.flights', path: '/flights' },
        { label: 'mp.nav.hotels', path: '/hotels' },
        { label: 'pk.nav.builder', path: '/agent/package' },
        { label: 'pk.nav.myPackages', path: '/agent/packages' },
      ]
    : [
        { label: 'pk.trip.umrahPackages', path: '/packages?type=umrah' },
        { label: 'pk.trip.hajjPackages', path: '/packages?type=hajj' },
        { label: 'mp.nav.hotels', path: '/hotels' },
        { label: 'mp.nav.quote', path: '/request-quotation' },
        { label: 'pk.nav.myBookings', path: '/packages/bookings' },
      ],
  about: [
    { label: 'footer.aboutUs', path: '#' },
    { label: 'footer.privacy', path: '#' },
    { label: 'footer.terms', path: '#' },
  ],
  connect: [
    { label: 'Facebook', path: 'https://facebook.com' },
    { label: 'Instagram', path: 'https://instagram.com' },
    { label: 'LinkedIn', path: 'https://linkedin.com' },
  ],
};

export default links;
