'use client';

import Link from 'next/link';
import { Suspense, type ComponentProps } from 'react';
import { useSearchParams } from 'next/navigation';
import { resolveZip } from '@/src/shopping-preferences';
import { useShoppingPreferences } from './use-shopping-preferences';

type Props = Omit<ComponentProps<typeof Link>, 'href'> & { href: string };

function ConfirmedLocationLink({ href, ...props }: Props) {
  const { zip } = useShoppingPreferences();
  const params = useSearchParams();
  const values = params.getAll('zip');
  const appliedZip = resolveZip(values.length === 1 ? values[0] : undefined, zip);
  return <Link {...props} href={`${href}?zip=${encodeURIComponent(appliedZip)}`} />;
}

export default function LocationLink(props: Props) {
  return <Suspense fallback={<Link {...props} />}><ConfirmedLocationLink {...props} /></Suspense>;
}
