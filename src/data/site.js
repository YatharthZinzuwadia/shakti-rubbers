// Company facts used across the site.
// Source: the client's old website (shakti.net.in) and its Google Business Profile, captured 17 Dec 2026.
// Every value here is the client's own; nothing is invented. Edit this file to change a fact everywhere.

export const site = {
  name: 'Shakti Rubbers',
  legalName: 'Shakti Rubbers',
  // Canonical domain of the live site (the client's current domain).
  url: 'https://www.shakti.net.in',
  founded: 1982,
  ceo: 'Hetal B Soni',
  staff: '11 to 25 people',
  iso: 'ISO 9001:2015',
  // Main action, worded the same in the nav, the hero, the close and the phone bar.
  action: { label: 'Request a quote', href: '/contact/#quote' },
  address: {
    // Printed exactly as the client's old site gives it.
    street: '18, Uttar Gujarat Audyogic Vasahat',
    landmark: 'Opp. Forge & Blower, Naroda Road',
    locality: 'Naroda',
    city: 'Ahmedabad',
    postcode: '380025',
    region: 'Gujarat',
    country: 'India',
    countryCode: 'IN',
    // From the Google Business Profile pin.
    geo: { lat: 23.0498577, lng: 72.6284366 },
  },
  phones: [
    { label: 'Mobile and WhatsApp', display: '+91 98240 50201', tel: '+919824050201' },
    { label: 'Office', display: '+91 79 2220 3925', tel: '+917922203925' },
  ],
  emails: [
    { label: 'Enquiries', address: 'info@shakti.net.in' },
    { label: 'Also', address: 'shaktirubbers@gmail.com' },
  ],
  whatsapp: 'https://wa.me/919824050201',
  // Customers named on the client's own site.
  clients: ['Adani Power', 'Shell Energy India', 'Hindalco Industries', 'Electrotherm India', 'GSFC'],
  // Elastomers and polymers the client lists for its compounds and parts.
  materials: [
    { name: 'EPDM', note: 'Butterfly valve sleeves, knife gate sleeves, dam gate seals, sheets' },
    { name: 'Nitrile (NBR)', note: 'Cutless bearing linings, valve sleeves, diaphragms' },
    { name: 'Viton (FKM)', note: 'Wafer check valve linings, valve sleeves, diaphragms' },
    { name: 'Neoprene (CR)', note: 'Expansion joint covers, dam gate seals, diaphragms' },
    { name: 'Natural rubber', note: 'Pinch valve sleeves, dam gate seals, sheets' },
    { name: 'Silicone', note: 'Sleeves, diaphragms, O-rings, sheets' },
    { name: 'Butyl and SBR', note: 'Pinch valve sleeves, diaphragms' },
    { name: 'HNBR, FFKM and PU', note: 'O-rings' },
    { name: 'PTFE', note: 'Diaphragms, O-rings and spares, −200 °C to +250 °C' },
  ],
}

// Full postal address on one line, as printed on the old site.
export const addressLine = `${site.address.street}, ${site.address.landmark}, ${site.address.city} ${site.address.postcode}, ${site.address.region}, ${site.address.country}`

// Map search for the address (OpenStreetMap; no tracking, no embed).
export const mapUrl = `https://www.openstreetmap.org/?mlat=${site.address.geo.lat}&mlon=${site.address.geo.lng}#map=17/${site.address.geo.lat}/${site.address.geo.lng}`

// Main navigation. The Products entry opens the picture-card panel (nav-cards).
export const nav = [
  { key: 'products', label: 'Products', href: '/products/', menu: true },
  { key: 'industries', label: 'Industries', href: '/industries/' },
  { key: 'quality', label: 'Quality', href: '/quality/' },
  { key: 'about', label: 'About', href: '/about/' },
  { key: 'contact', label: 'Contact', href: '/contact/' },
]
