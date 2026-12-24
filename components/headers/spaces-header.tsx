'use client'
import MarkdownVersionHistory from '@/components/markdown-version-history'
import { ThreadContextMenu } from '@/components/thread-context-menu'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import React from 'react'

interface SpacesHeaderProps {
  spaceId: string;
  spaceTitle: string;
  threadId?: string;
  threadTitle?: string;
  isOwner?: boolean;
  threadType?: string;
  currentMarkdownVersion?: number;
  onVersionRevert?: (newContent: string) => void;
}

export const SpacesHeader: React.FC<SpacesHeaderProps> = ({ 
  spaceId, 
  spaceTitle, 
  threadId, 
  threadTitle, 
  isOwner, 
  threadType,
  currentMarkdownVersion,
  onVersionRevert 
}) => {
  const router = useRouter()
  const params = useParams()
  const { data: session } = useSession()
  
  // If threadId is not provided directly, try to get it from the URL params
  const threadIdToUse = threadId || (params?.threadId as string)
  const threadTitleToUse = threadTitle || "Thread"

  return (
    <header className="p-5 w-full fixed flex justify-between items-center z-10 bg-primary-foreground border-b">
      <div className='flex items-center gap-2'>
        <ArrowLeft
          className="cursor-pointer size-7 hover:size-[29px] transition-all"
          onClick={() => router.back()}
        />
        <span className="flex items-center space-x-3">
          <Link
            href="/"
            className="text-sm text-primary hover:text-primary-500 bg-secondary hover:bg-muted-foreground/10 py-1 px-2 rounded-md transition-colors"
          >
            Home
          </Link>
          <ChevronRight size="15" />
          <Link
            href="/spaces"
            className="text-sm text-primary hover:text-primary-500 bg-secondary hover:bg-muted-foreground/10 py-1 px-2 rounded-md transition-colors"
          >
            Spaces
          </Link>
          <ChevronRight size="15" />
          <Link
            href={`/spaces/${spaceId}`}
            className="text-sm text-primary font-semibold hover:text-primary-500 bg-secondary hover:bg-muted-foreground/10 py-1 px-2 rounded-md transition-colors"
          >
            {spaceTitle}
          </Link>
        </span>
      </div>
      
      {/* Show options if threadId exists and user is the owner */}
      {threadIdToUse && (
        <div className="flex items-center gap-2">
          {/* Show version history for PRFAQ threads */}
          {threadType === 'PRFAQ' && (
            <MarkdownVersionHistory
              threadId={threadIdToUse}
              currentVersion={currentMarkdownVersion}
              onVersionRevert={onVersionRevert}
              isOwner={isOwner}
            />
          )}
          {isOwner && (
            <ThreadContextMenu 
              threadId={threadIdToUse}
              threadTitle={threadTitleToUse}
              spaceId={spaceId}
            />
          )}
        </div>
      )}
    </header>
  )
}

export default SpacesHeader
