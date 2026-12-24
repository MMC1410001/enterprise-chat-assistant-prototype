'use client'

import { Chat } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Bot, Brain, MoreHorizontal, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { toast } from 'sonner'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import { SidebarMenuButton, SidebarMenuItem } from './ui/sidebar'

type HistoryItemProps = {
  chat: Chat
}

const truncateToFourWords = (text: string) => {
  const words = text.split(' ');
  return words.slice(0, 4).join(' ') ;
};

const HistoryItem: React.FC<HistoryItemProps> = ({ chat }) => {
  const pathname = usePathname()
  const router = useRouter()
  const isActive = pathname === `/search/${chat.id}`
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Check if this is a Finance or acmefinance Agent conversation
  const isFinanceAgent = chat.title === 'finance' || chat.type === 'finance'
  const isacmefinanceAgent = chat.title === 'one_finance' || chat.type === 'acmefinance'
  
  // Determine what to display in the history item
  const displayTitle = (isFinanceAgent || isacmefinanceAgent) && chat.messages && chat.messages.length > 0
    ? String(chat.messages[0].content) // Show the first message as string
    : isacmefinanceAgent
    ? 'acmefinance Chat'
    : isFinanceAgent
    ? 'Finance Chat'
    : chat.title // Default to the title

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    if (isDeleting) return
    
    try {
      setIsDeleting(true)
      
      const response = await fetch('/api/chat/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ threadId: chat.id }),
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        toast.success('Chat deleted successfully')
        // If we're currently viewing this chat, redirect to home
        if (isActive) {
          router.push('/search')
        }
        // Force refresh the list
        router.refresh()
      } else {
        toast.error(data.error || 'Failed to delete chat')
      }
    } catch (error) {
      console.error('Error deleting chat:', error)
      toast.error('An error occurred while deleting the chat')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <SidebarMenuItem className="group relative">
      <div className="flex w-full">
        <SidebarMenuButton
          asChild
          isActive={isActive}
          className={cn(`h-auto flex-col gap-0.5 items-start p-2 rounded-md hover:bg-accent transition-colors duration-300 py-2 flex-grow`, isActive && 'bg-blue-600')}
          tooltip={isFinanceAgent ? String(displayTitle) : chat.title}
        >
          <Link href={`/search/${chat.id}`} className="peer">
            <div className="flex items-center gap-2 w-full group-data-[collapsible=icon]:justify-center">
              {isFinanceAgent ? (
                <Bot className="size-4 shrink-0" />
              ) : isacmefinanceAgent ? (
                <Brain className="size-4 shrink-0" />
              ) : null}
              <div className="flex flex-col w-full overflow-hidden group-data-[collapsible=icon]:hidden">
                <div className="text-xs font-medium truncate select-none w-full">
                {truncateToFourWords(displayTitle)}
                </div>
              </div>
            </div>
          </Link>
        </SidebarMenuButton>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button 
              onClick={(e) => e.stopPropagation()} 
              className="absolute right-2 top-1/2 transform -translate-y-1/2 opacity-0 hover:opacity-100 peer-hover:opacity-100 transition-opacity p-1 rounded-sm hover:bg-accent"
            >
              <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem 
              onClick={handleDelete}
              className="text-destructive focus:text-destructive cursor-pointer"
              disabled={isDeleting}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {isDeleting ? 'Deleting...' : 'Delete'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </SidebarMenuItem>
  )
}

export default HistoryItem
