import { cn } from '@/lib/utils'
import React from 'react'
import rehypeExternalLinks from 'rehype-external-links'
import remarkGfm from 'remark-gfm'
import { CollapsibleMessage } from './collapsible-message'
import { MemoizedReactMarkdown } from './ui/markdown'

type UserMessageProps = {
  message: string
  messageId?: string
  onEdit?: (messageId: string, newContent: string) => void
  onSend?: (messageId: string, newContent: string) => void
}

export const UserMessage: React.FC<UserMessageProps> = ({ 
  message
}) => {
  return (
    <CollapsibleMessage 
      role="user"
    >
      <div className="break-words w-full">
        <MemoizedReactMarkdown
          rehypePlugins={[[rehypeExternalLinks, { target: '_blank' }]]}
          remarkPlugins={[remarkGfm]}
          className={cn(
            'prose-sm prose-neutral prose-a:text-accent-foreground/50'
          )}
        >
          {message}
        </MemoizedReactMarkdown>
      </div>
    </CollapsibleMessage>
  )
}
