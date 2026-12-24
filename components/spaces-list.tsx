'use client'
import { getUserSpaces } from '@/lib/actions/space'
import { cn } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, ChevronUp, Folder, Users } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { MouseEvent, useEffect, useState } from 'react'
import { SpaceContextMenu } from './space-context-menu'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible'
import { Button } from './ui/button'
import { CreateSpaceDialog } from './create-space-dialog'

interface Space {
  id: string
  name: string
  description?: string | null
  threadCount: number
  mode?: string
}

const containerVariants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.1,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: -8 },
  show: { opacity: 1, y: 0 },
}

export function SpacesList({ userId }: { userId: string }) {
  const [spaces, setSpaces] = useState<Space[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  const loadSpaces = async () => {
    if (!userId) return
    
    try {
      const userSpaces = await getUserSpaces(userId)
      setSpaces(userSpaces)
    } catch (error) {
      console.error('Failed to load spaces:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadSpaces()
  }, [userId, pathname])

  const handleSpaceClick = (e: MouseEvent, spaceId: string) => {
    // If the click is from the context menu, don't navigate
    if ((e.target as HTMLElement).closest('.space-context-menu')) {
      e.preventDefault()
      return
    }
    
    router.push(`/spaces/${spaceId}`)
  }

  // if (isLoading) { // TBC
  //   return (
  //     <div className="space-y-2 py-2">
  //       {Array.from({ length: 3 }).map((_, i) => (
  //         <div key={i} className="h-9 rounded-md bg-muted animate-pulse" />
  //       ))}
  //     </div>
  //   )
  // }

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} >
    <div className="space-y-2 py-2">
      <CollapsibleTrigger asChild className='cursor-pointer'>
      <div className="px-2 group-data-[collapsible=icon]:hidden">
        <span className='text-xs font-medium flex items-center gap-3 text-muted-foreground'>
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          <Users size={14} />
          <span className='select-none'>Spaces</span>
          <div className="group-data-[collapsible=icon]:hidden">
            <CreateSpaceDialog />
          </div>
        </span>
      </div>
      </CollapsibleTrigger>
      
      {spaces.length === 0 && !isLoading ? (
        <div className="px-2 py-4 text-center">
          <p className="text-sm text-muted-foreground">No spaces yet</p>
          <p className="text-xs text-muted-foreground mt-1">Create your first space to get started</p>
        </div>
      ) : (
        <CollapsibleContent className="space-y-1">
        <AnimatePresence>
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-1"
          >
            {spaces.map((space, index) => (
              <motion.div
                key={space.id}
                variants={itemVariants}
                exit={{ opacity: 0, y: -10 }}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-1 text-xs transition-colors hover:bg-muted/50 cursor-pointer group",
                  pathname === `/spaces/${space.id}` && "bg-muted font-medium"
                )}
                onClick={(e) => handleSpaceClick(e, space.id)}
                title={space.name}
              >
                <div className="flex items-center justify-center">
                  {space.mode === 'PRFAQ' ? (
                    <span className="h-4 w-4 text-blue-500 flex items-center justify-center text-xs font-bold">P</span>
                  ) : (
                    <Folder className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <span className="truncate">{space.name}</span>

                <div className="ml-auto flex items-center">
                  {space.threadCount > 0 && (
                    <span className="text-xs text-muted-foreground mr-1">
                      {space.threadCount}
                    </span>
                  )}

                  <div className="space-context-menu opacity-0 group-hover:opacity-100 transition-opacity">
                    <SpaceContextMenu
                      spaceId={space.id}
                      spaceName={space.name}
                    />
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
        </CollapsibleContent>
      )}
    </div>
    </Collapsible>
  )
}