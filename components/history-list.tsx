"use client";

import { Chat } from '@/lib/types';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageSquare } from 'lucide-react';
import Link from 'next/link';
import HistoryItem from './history-item';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from './ui/sidebar';

type HistoryListProps = {
  chats: Chat[]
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

type GroupedChats = {
  today: Chat[];
  yesterday: Chat[];
  lastWeek: Chat[];
  previous30Days: Chat[];
  byMonth: Record<string, Chat[]>;
}

function groupChatsByDate(chats: Chat[]): GroupedChats {
  const now = new Date();
  
  // Define time boundaries
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const lastWeekStart = new Date(today);
  lastWeekStart.setDate(lastWeekStart.getDate() - 7);
  
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  
  const result: GroupedChats = {
    today: [],
    yesterday: [],
    lastWeek: [],
    previous30Days: [],
    byMonth: {}
  };
  
  chats.forEach(chat => {
    const chatDate = new Date(chat.createdAt);
    
    // Check if chat is from today
    if (chatDate >= today) {
      result.today.push(chat);
    }
    // Check if chat is from yesterday
    else if (chatDate >= yesterday) {
      result.yesterday.push(chat);
    }
    // Check if chat is from last week (but not today or yesterday)
    else if (chatDate >= lastWeekStart) {
      result.lastWeek.push(chat);
    }
    // Check if chat is from previous 30 days (but not in the above categories)
    else if (chatDate >= thirtyDaysAgo) {
      result.previous30Days.push(chat);
    }
    // Group by month for older chats
    else {
      const monthYear = chatDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      if (!result.byMonth[monthYear]) {
        result.byMonth[monthYear] = [];
      }
      result.byMonth[monthYear].push(chat);
    }
  });
  
  return result;
}

export function HistoryList({ chats }: HistoryListProps) {
  if(!chats) {
    return null;
  }
  
  const groupedChats = groupChatsByDate(chats);
  
  return (
    <div className="flex-1 overflow-y-auto mb-2 relative">
      <div className="group-data-[collapsible=icon]:hidden">
        {!chats?.length ? (
          <div className="px-2 text-foreground/30 text-sm text-center py-4">
            No search history
          </div>
        ) : (
          <SidebarMenu>
            <AnimatePresence>
              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="show"
                className="space-y-2"
              >
                {/* Today's chats */}
                {groupedChats.today.length > 0 && (
                  <div className="mt-2">
                    <div className="px-3 text-xs font-semibold text-muted-foreground mb-2">Today</div>
                    <div className="space-y-1">
                      {groupedChats.today.map((chat) => (
                        <motion.div
                          key={chat.id}
                          variants={itemVariants}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <HistoryItem chat={chat} />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Yesterday's chats */}
                {groupedChats.yesterday.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-muted/40">
                    <div className="px-3 text-xs font-semibold text-muted-foreground mb-2">Yesterday</div>
                    <div className="space-y-1">
                      {groupedChats.yesterday.map((chat) => (
                        <motion.div
                          key={chat.id}
                          variants={itemVariants}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <HistoryItem chat={chat} />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Last Week's chats */}
                {groupedChats.lastWeek.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-muted/40">
                    <div className="px-3 text-xs font-semibold text-muted-foreground mb-2">Last Week</div>
                    <div className="space-y-1">
                      {groupedChats.lastWeek.map((chat) => (
                        <motion.div
                          key={chat.id}
                          variants={itemVariants}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <HistoryItem chat={chat} />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Previous 30 days chats */}
                {groupedChats.previous30Days.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-muted/40">
                    <div className="px-3 text-xs font-semibold text-muted-foreground mb-2">Previous 30 days</div>
                    <div className="space-y-1">
                      {groupedChats.previous30Days.map((chat) => (
                        <motion.div
                          key={chat.id}
                          variants={itemVariants}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <HistoryItem chat={chat} />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Monthly grouped chats - with enhanced spacing and separator */}
                {Object.entries(groupedChats.byMonth).map(([monthYear, monthChats], index) => (
                  <div key={monthYear} className="mt-10 pt-4 border-t border-muted/40">
                    <div className="px-3 text-xs font-semibold text-muted-foreground mb-2">{monthYear}</div>
                    <div className="space-y-1">
                      {monthChats.map((chat) => (
                        <motion.div
                          key={chat.id}
                          variants={itemVariants}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <HistoryItem chat={chat} />
                        </motion.div>
                      ))}
                    </div>
                  </div>
                ))}
              </motion.div>
            </AnimatePresence>
          </SidebarMenu>
        )}
      </div>
      
      {/* Collapsed view - show single icon */}
      <div className="hidden group-data-[collapsible=icon]:block">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip="Chat History"
            >
              <Link href={chats?.length > 0 ? `/search/${chats[0].id}` : '/search'} className="flex items-center justify-center w-full">
                <MessageSquare className="size-4" />
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </div>
      
      <div className="mt-auto">
        {/* <ClearHistory empty={!chats?.length} /> */}
      </div>
    </div>
  )
}
