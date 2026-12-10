// Datos estructurados de los precios (schema.org Offer), armados desde el
// contenido editable: si un precio cambia en el panel, cambia acá también.
// Cada oferta apunta al ProfessionalService de app/layout.tsx por su @id
// (offeredBy), sin volver a declararlo: un segundo nodo del negocio sin nombre
// ni dirección se lee como otra organización incompleta.
import type { LandingContent } from './schema'

const SITE = 'https://forjo.studio/'

/** "$15.000" → 15000 · "Desde $180.000" → 180000 · sin dígitos → null. */
function monto(precio: string): number | null {
  const limpio = precio.replace(/[^\d,]/g, '').replace(',', '.')
  if (!limpio) return null
  const n = Number(limpio)
  return Number.isFinite(n) && n > 0 ? n : null
}

function urlAbsoluta(href: string): string | undefined {
  if (!href) return undefined
  if (/^https?:\/\//.test(href)) return href
  return new URL(href, SITE).toString()
}

function oferta(nombre: string, precio: string, unidad: string, href: string) {
  const n = monto(precio)
  if (n === null) return null
  const base = {
    '@type': 'Offer',
    name: nombre,
    priceCurrency: 'ARS',
    url: urlAbsoluta(href),
  }
  if (/desde/i.test(precio)) {
    return { ...base, priceSpecification: { '@type': 'PriceSpecification', minPrice: n, priceCurrency: 'ARS' } }
  }
  if (/mes/i.test(unidad)) {
    return {
      ...base,
      price: n,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: n,
        priceCurrency: 'ARS',
        referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' },
      },
    }
  }
  return { ...base, price: n }
}

/** Catálogo de ofertas de la sección Servicios, o null si está oculta o no hay precios. */
export function offerCatalogJsonLd(c: LandingContent) {
  if (c.hidden.includes('services')) return null
  const grupos = c.services.items
    .map((item) => {
      const servicio = (item.kicker || item.title).replace(/\s*\n\s*/g, ' ').trim()
      const ofertas = item.plans.length
        ? item.plans.map((p) => oferta(`${servicio} · ${p.name}`, p.price, p.unit, p.ctaHref))
        : [oferta(servicio, item.price, '', item.ctaHref)]
      const validas = ofertas.filter((o) => o !== null)
      if (!validas.length) return null
      return {
        '@type': 'OfferCatalog',
        name: servicio,
        itemListElement: validas.map((o) => ({
          ...o,
          itemOffered: { '@type': 'Service', name: servicio },
          offeredBy: { '@id': `${SITE}#business` },
        })),
      }
    })
    .filter((g) => g !== null)
  if (!grupos.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    '@id': `${SITE}#servicios`,
    name: 'Servicios de Forjo Studio',
    url: `${SITE}#servicios`,
    itemListElement: grupos,
  }
}
