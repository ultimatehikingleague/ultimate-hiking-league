import { getTranslations } from 'next-intl/server'
import OrderStatus from './OrderStatus'

export async function generateMetadata() {
  const t = await getTranslations('orderStatus')
  return { title: `${t('yourOrder')} | ULTIMATE`, robots: { index: false, follow: false }, referrer: 'no-referrer' as const }
}

export default async function OrderPage() {
  const store = await getTranslations('outdoorStore')
  return <OrderStatus tagline={store('journey')} />
}
