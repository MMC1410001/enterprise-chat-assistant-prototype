'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

export function SearchLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  useEffect(() => {
    if (pathname === '/search') {
      // Ensure scroll reset happens after render
      setTimeout(() => window.scrollTo(0, 0), 0)
    }
  }, [pathname])

  return <>{children}</>
}
