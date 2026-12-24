import { cn } from '@/lib/utils';
import React, { cache } from 'react';
import { History } from './history';
import { HistoryList } from './history-list';
import { getChats } from '@/lib/actions/chat-db';

type HistoryContainerProps = {
  location: 'sidebar' | 'header',
  session: { user: { id: string, email: string, image: string, name: string} } | null;
  isSignin: boolean;
}

const loadChats = cache(async (userId?: any) => {
  return await getChats(userId)
})

const HistoryContainer: React.FC<HistoryContainerProps> = async ({
  location,
  session,
  isSignin,
}) => {
  const enableSaveChatHistory =
    process.env.NEXT_PUBLIC_ENABLE_SAVE_CHAT_HISTORY === 'true'
  if (!enableSaveChatHistory) {
    return null
  }

  const chats = await loadChats(session?.user.id)

  return (
    <div
      className={cn(location === 'header'
      ? 'block lg:hidden'
      : isSignin
      ? 'hidden'
      : 'hidden sm:block')}
    >
      <History session={session} location={location}>
        <HistoryList chats={chats} />
      </History>
    </div>
  )
}

export default HistoryContainer
