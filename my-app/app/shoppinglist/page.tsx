import LocationLink from '../components/location-link';
import Link from 'next/link';
import ShoppingListPanel from '../components/shopping-list-panel';

export default async function ShoppingListPage({ searchParams }: PageProps<'/shoppinglist'>) {
  const { zip } = await searchParams;
  const explicitZip = typeof zip === 'string' && /^\d{5}$/.test(zip) ? zip : null;
  return <main id="main-content" className="shopping-list-page">{explicitZip ? <Link href={`/?zip=${explicitZip}`} className="text-link">← Back to the shop</Link> : <LocationLink href="/" className="text-link">← Back to the shop</LocationLink>}<ShoppingListPanel /></main>;
}
