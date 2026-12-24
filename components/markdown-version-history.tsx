"use client"

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { getMarkdownVersions, revertToMarkdownVersion } from '@/lib/actions/markdown-versions'
import { cn } from '@/lib/utils'
import styles from '@/styles/md.module.css'
import { Clock, History } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { toast } from 'sonner'

interface MarkdownVersionData {
  id: string
  content: string
  version: number
  createdAt: Date
  updatedAt: Date
  threadId: string
  createdById: string
}

interface MarkdownVersionHistoryProps {
  threadId: string
  currentVersion?: number
  onVersionRevert?: (newContent: string) => void
  onPreviewVersion?: (content: string | null) => void
  viewVersion?: (content: string | null) => void
  isOwner?: boolean
}

export function MarkdownVersionHistory({ 
  threadId, 
  currentVersion, 
  onVersionRevert,
  onPreviewVersion, 
  isOwner = false 
}: MarkdownVersionHistoryProps) {
  const { data: session } = useSession()
  const [versions, setVersions] = useState<MarkdownVersionData[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isReverting, setIsReverting] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [previewVersion, setPreviewVersion] = useState<MarkdownVersionData | null>(null)

  const loadVersions = async () => {
    console.log('loadVersions called, isOpen:', isOpen, 'threadId:', threadId)
    if (!isOpen) return
    
    setIsLoading(true)
    try {
      console.log('Calling getMarkdownVersions for threadId:', threadId)
      const versionData = await getMarkdownVersions(threadId)
      console.log('Received version data:', versionData)
      setVersions(versionData)
    } catch (error) {
      console.error('Error loading versions:', error)
      toast.error('Failed to load version history')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadVersions()
  }, [isOpen, threadId])

  const handleRevert = async (versionId: string, content: string) => {
    console.log('handleRevert called:', { versionId, contentLength: content.length, userId: session?.user?.id, isOwner })
    
    if (!session?.user?.id || !isOwner) {
      console.log('Permission denied for revert')
      toast.error('You do not have permission to revert versions')
      return
    }

    setIsReverting(versionId)
    try {
      console.log('Calling revertToMarkdownVersion')
      await revertToMarkdownVersion(threadId, versionId, session.user.id)
      console.log('Revert successful')
      toast.success('Successfully reverted to selected version')
      onVersionRevert?.(content)
      setIsOpen(false)
      // Reload versions to show the new version created by revert
      console.log('Reloading versions after revert')
      await loadVersions()
    } catch (error) {
      console.error('Error reverting version:', error)
      toast.error('Failed to revert to selected version')
    } finally {
      setIsReverting(null)
    }
  }

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const truncateContent = (content: string, maxLength: number = 200) => {
    if (content.length <= maxLength) return content
    return content.substring(0, maxLength) + '...'
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <div className="relative group">
          <History
            className="cursor-pointer size-7 hover:size-[29px] transition-all"
            onClick={() => setIsOpen(true)}
          />
          <span className="absolute -bottom-9 left-1/2 -translate-x-1/2 hidden group-hover:block bg-popover px-2 py-1 rounded-md shadow-sm text-xs whitespace-nowrap border z-50">
            Version History
          </span>
        </div>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="size-5" />
            Markdown Version History
          </DialogTitle>
          <DialogDescription>
            View and revert to previous versions of your PRFAQ markdown content.
            {!isOwner && " (View only - you cannot revert versions)"}
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : versions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <History className="size-12 mx-auto mb-4 opacity-50" />
              <p>No version history available</p>
              <p className="text-sm">Versions will appear here after you generate or modify PRFAQ content</p>
            </div>
          ) : (
            versions.map((version, index) => (
              <Card key={version.id} className={cn(
                "transition-all duration-200",
                version.version === currentVersion && "ring-2 ring-primary"
              )}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-lg">
                        Version {version.version}
                      </CardTitle>
                      {version.version === currentVersion && (
                        <Badge variant="default">Current</Badge>
                      )}
                      {index === 0 && version.version !== currentVersion && (
                        <Badge variant="secondary">Latest</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <CardDescription className="flex items-center gap-1 text-xs">
                        <Clock className="size-3" />
                        {formatDate(version.createdAt)}
                      </CardDescription>
                      {isOwner && version.version !== currentVersion && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (previewVersion?.id === version.id) {
                              setPreviewVersion(null);
                              onPreviewVersion?.(null);
                            } else {
                              setPreviewVersion(version);
                              onPreviewVersion?.(version.content);
                            }
                            setIsOpen(false);
                          }}
                          className="flex items-center gap-1"
                        >
                          Preview
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="text-sm text-muted-foreground">
                      Content preview:
                    </div>
                    <div className={cn(
                      "max-h-40 overflow-y-auto border rounded-lg p-3 bg-muted/30",
                      styles.markdown_wrapper
                    )}>
                      <Markdown
                        remarkPlugins={[remarkGfm as any]}
                        className="text-sm"
                      >
                        {truncateContent(version.content)}
                      </Markdown>
                    </div>
                    {version.content.length > 200 && (
                      <div className="text-xs text-muted-foreground">
                        Content truncated for preview. Full content will be restored when reverted.
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default MarkdownVersionHistory