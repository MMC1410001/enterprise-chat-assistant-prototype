import { cn } from '@/lib/utils'
import { AnchorHTMLAttributes, DetailedHTMLProps, ReactNode } from 'react'

type CustomLinkProps = Omit<
  DetailedHTMLProps<AnchorHTMLAttributes<HTMLAnchorElement>, HTMLAnchorElement>,
  'ref'
> & {
  children: ReactNode
}

export function Citing({
  href,
  children,
  className,
  ...props
}: CustomLinkProps) {
  const childrenText = children?.toString() || ''
  // console.log('Citing component childrenText:', childrenText)
  // Check if this is a citation number (e.g., [1], [2], etc.) or just a number
  const isCitation = /^\[\d+\]$/.test(childrenText)
  const isNumber = /^\d+$/.test(childrenText)
  
  // Extract just the number if it's a citation or use the number directly
  const citationNumber = isCitation 
    ? childrenText.replace(/[\[\]]/g, '') 
    : isNumber ? childrenText : null
  
  const linkClasses = cn(
    citationNumber
      ? 'text-xs text-primary inline-flex items-center hover:underline duration-200 no-underline cursor-pointer'
      : 'hover:underline inline-flex items-center gap-1.5 text-primary',
    className
  )
// console.log('Citing component', { href, children, citationNumber, linkClasses })
// console.log('type of window', typeof window);
  // If the URL is a placeholder, try to extract a real URL from the text
  const finalHref = href?.startsWith('https://example.com/citation/') && typeof window !== 'undefined'
    ? window.localStorage.getItem(`citation_${citationNumber}`) || href
    : href

  return (
    <a
      href={finalHref}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClasses}
      {...props}
    >
      {citationNumber ? `${citationNumber}` : children}
    </a>
  )
}
