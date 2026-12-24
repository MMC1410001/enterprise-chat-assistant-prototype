import { cn } from '@/lib/utils'
import { ChevronDown, UserCircle2 } from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from './ui/collapsible'
import { IconLogo } from './ui/icons'
import { Separator } from './ui/separator'

interface CollapsibleMessageProps {
  children: React.ReactNode
  role: 'user' | 'assistant'
  isCollapsible?: boolean
  isOpen?: boolean
  header?: React.ReactNode
  onOpenChange?: (open: boolean) => void
  showBorder?: boolean
  showIcon?: boolean
  leftAction?: React.ReactNode
}

export function CollapsibleMessage({
  children,
  role,
  isCollapsible = false,
  isOpen = true,
  header,
  onOpenChange,
  showBorder = true,
  showIcon = true,
  leftAction
}: CollapsibleMessageProps) {
  const content = <div className="flex-1 font-normal">{children}</div>

  // For user messages, we'll use a different layout with content on the right
  if (role === 'user') {
    return (
      <div className="flex flex-row-reverse gap-3 group">

        {isCollapsible ? (
          <div
            className={cn(
              'flex-1 rounded-2xl p-4',
              showBorder && 'border border-border/50'
            )}
          >
            <Collapsible
              open={isOpen}
              onOpenChange={onOpenChange}
              className="w-full"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full group">
                <div className="flex items-center justify-between w-full gap-2">
                  {header && <div className="text-sm w-full">{header}</div>}
                  <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="data-[state=closed]:animate-collapse-up data-[state=open]:animate-collapse-down">
                <Separator className="my-4 border-border/50" />
                {content}
              </CollapsibleContent>
            </Collapsible>
          </div>
        ) : (
          <div className="relative ml-auto inline-block max-w-[80%] rounded-2xl py-2 px-3 bg-primary/10 dark:bg-primary/20 border border-primary/20 dark:border-primary/30">
            {content}
            {/* Left action container */}
            {leftAction && (
              <div className="absolute -left-8 top-2">
                {leftAction}
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  // For assistant messages, keep the original left-aligned layout
  return (
    <div className="flex gap-3">

      {isCollapsible ? (
        <div
          className={cn(
            'flex-1 rounded-2xl p-4',
            showBorder && 'border border-border/50'
          )}
        >
          <Collapsible
            open={isOpen}
            onOpenChange={onOpenChange}
            className="w-full"
          >
            <CollapsibleTrigger className="flex items-center justify-between w-full group">
              <div className="flex items-center justify-between w-full gap-2">
                {header && <div className="text-sm w-full">{header}</div>}
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </div>
            </CollapsibleTrigger>
            <CollapsibleContent className="data-[state=closed]:animate-collapse-up data-[state=open]:animate-collapse-down">
              <Separator className="my-4 border-border/50" />
              {content}
            </CollapsibleContent>
          </Collapsible>
        </div>
      ) : (
        <div className="flex-1 rounded-2xl py-2">{content}</div>
      )}
    </div>
  )
}
