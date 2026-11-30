'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { useShoppingPreferences } from './use-shopping-preferences';

export default function LocationLink({ href, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const { zip } = useShoppingPreferences();
  return <Link {...props} href={`${href}?zip=${encodeURIComponent(zip)}`} />;
}
