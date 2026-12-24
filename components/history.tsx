'use client'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger
} from "@/components/ui/sidebar"
import { righteous } from '@/fonts'
import { cn } from '@/lib/utils'
import { History as HistoryIcon, Plus, Users } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Suspense, useTransition } from 'react'
import { CreateSpaceDialog } from './create-space-dialog'
import { HeaderRightMenu } from './header-trigger'
import { HistorySkeleton } from './history-skeleton'
import { SpacesList } from "./spaces-list"
import { IconLogo } from './ui/icons'

type HistoryProps = {
  session: { user: { id: string, email: string, image: string, name: string} } | null
  location: 'sidebar' | 'header'
  children?: React.ReactNode
}

export function History({ session, location, children }: HistoryProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const onOpenChange = (open: boolean) => {
    if (open) {
      startTransition(() => {
        router.refresh()
      })
    }
  }
 
  return (
    <Sidebar side="left" variant="sidebar" collapsible="icon" className='bg-muted/90 fixed'>
      <SidebarHeader className="flex flex-row justify-between items-center">
        <Link href="/" className="flex items-center gap-2 px-2 py-3">
          <IconLogo className={cn('size-3')} />
          <span className={cn("font-semibold text-sm group-data-[collapsible=icon]:hidden", righteous.className)}>ACMEASSIST</span>
        </Link>
        <div className="group-data-[collapsible=icon]:hidden">
          <SidebarTrigger />
        </div>
      </SidebarHeader>
      <SidebarContent className="flex flex-col px-2 py-4 h-full group-data-[collapsible=icon]:px-1">
        <SidebarMenu>
          <SidebarGroup className="items-center">
            <SidebarMenuButton asChild tooltip="New Chat">
              <Link href="/search" className="flex items-center border border-muted-foreground/20 bg-secondary font-medium text-muted-foreground justify-center rounded-md gap-2 group-data-[collapsible=icon]:justify-center w-full">
                <Plus className="size-4" />
                <span className="group-data-[collapsible=icon]:hidden">New Chat</span>
              </Link>
            </SidebarMenuButton>
          </SidebarGroup>
        </SidebarMenu>
        
        {session && (
          <SidebarGroup>
            <div className="group-data-[collapsible=icon]:hidden">
              <SpacesList userId={session.user.id} />
            </div>
            {/* Spaces icon for collapsed view */}
            <div className="hidden group-data-[collapsible=icon]:flex justify-center">
              <SidebarMenuButton tooltip="Spaces"
                  onClick={() => {
                    const sidebarTrigger = document.querySelector('[data-sidebar="trigger"]') as HTMLButtonElement;
                    if (sidebarTrigger) sidebarTrigger.click();
                  }}
                  className="flex items-center justify-center rounded-md py-1.5 text-sm transition-colors hover:bg-muted/50 cursor-pointer"
                >
                  <Users className="h-4 w-4 text-muted-foreground" />
              </SidebarMenuButton>
            </div>
          </SidebarGroup>
        )}
        
        <SidebarGroup>
          <div className="flex items-center px-2 group-data-[collapsible=icon]:justify-center">
            <SidebarGroupLabel className='flex items-center gap-2 group-data-[collapsible=icon]:hidden text-muted-foreground'>
              <HistoryIcon size={14} />
              <span>History</span>
            </SidebarGroupLabel>
          </div>
          <div className="flex-1 overflow-y-auto group-data-[collapsible=icon]:hidden">
            <Suspense fallback={<HistorySkeleton />}>{children}</Suspense>
          </div>
          {/* History icon for collapsed view */}
          <div className="hidden group-data-[collapsible=icon]:flex justify-center">
            <SidebarMenuButton tooltip="Chat History"
                onClick={() => {
                  const sidebarTrigger = document.querySelector('[data-sidebar="trigger"]') as HTMLButtonElement;
                  if (sidebarTrigger) sidebarTrigger.click();
                }}
                className="flex items-center justify-center rounded-md py-1.5 text-sm transition-colors hover:bg-muted/50 cursor-pointer"
              >
                <HistoryIcon className="h-4 w-4 text-muted-foreground" />
            </SidebarMenuButton>
          </div>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarFooter className='pt-4 pb-4'>
        {session && (
          <div className="cursor-pointer flex justify-start items-center gap-3 px-4 group-data-[collapsible=icon]:hidden">
            <HeaderRightMenu
              trigger={
                <span className="flex items-center gap-2">
                  <img
                    className="border-2 border-gray-300 rounded-full cursor-pointer"
                    src={session?.user?.image || ''}
                    alt="user image"
                    width={32}
                    height={32}
                  />
                  <p className='text-sm text-muted-foreground'>{session?.user?.name}</p>
                </span>
              }
              session={session} 
            />
          </div>
        )}
        
        <div className="hidden group-data-[collapsible=icon]:flex justify-center">
            <SidebarTrigger title="Open sidebar"/>
        </div>
      </SidebarFooter>
      
      <SidebarRail />
    </Sidebar>
  )
}
