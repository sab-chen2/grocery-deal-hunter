import StoreExplorer from '../components/store-explorer';

export default async function Compare({ searchParams }: PageProps<'/compare'>) {
  const { zip } = await searchParams;
  const initialZip = typeof zip === 'string' && /^\d{5}$/.test(zip) ? zip : undefined;
  return <StoreExplorer key={initialZip} comparison initialZip={initialZip} />;
}
