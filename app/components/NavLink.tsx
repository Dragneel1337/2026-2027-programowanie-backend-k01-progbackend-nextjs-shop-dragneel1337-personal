'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isSectionActive } from '../lib/nav';

export default function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();

  let ariaCurrent: 'page' | 'true' | undefined;
  if (pathname === href) {
    ariaCurrent = 'page';
  } else if (isSectionActive(pathname, href)) {
    ariaCurrent = 'true';
  }

  return (
    <Link href={href} aria-current={ariaCurrent}>
      {children}
    </Link>
  );
}
