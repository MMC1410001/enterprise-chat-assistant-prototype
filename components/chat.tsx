'use client'

import { CHAT_ID } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Message, useChat } from 'ai/react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ChatMessages } from './chat-messages'
import { ChatPanel } from './chat-panel'
import KPIndicators from './modules/kpi'
import OurEvents from './modules/our-events'
import RSSFeedComponent from './modules/rss-feed'
import { useRouter } from 'next/navigation'

export function Chat({
  id,
  savedMessages = [],
  query,
  threadType
}: {
  id: string
  savedMessages?: Message[]
  query?: string
  threadType?: string
}) {

  const contextRef = useRef<string | undefined>();
  const [currentAgent, setCurrentAgent] = useState<'general' | 'finance' | 'one_finance' | 'devils_advocate'>(threadType?.toLowerCase() as 'general' | 'finance' | 'one_finance' | 'devils_advocate' || 'general');
  const [searchMode, setSearchMode] = useState("deep");
  const router = useRouter();

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    setMessages,
    stop,
    append,
    data,
    setData,
  } = useChat({
    initialMessages: savedMessages,
    id: CHAT_ID,
    body: {
      id,
      useAgent: currentAgent,
      deepSearch: searchMode
    },
    onFinish: () => {
      window.history.replaceState({}, '', `/search/${id}`);
      router.refresh();
    },
    onError: error => {
      toast.error(`Error in chat: ${error.message}`)
    },
    sendExtraMessageFields: false, // Disable extra message fields
    streamProtocol: currentAgent !== 'general' ? 'text' : 'data'
  })

  useEffect(() => {
    setMessages(savedMessages)
    // Reset scroll position when navigating to search page
    window.scrollTo(0, 0)
    // Set current agent based on thread type when thread changes
    setCurrentAgent(threadType?.toLowerCase() as 'general' | 'finance' | 'one_finance' | 'devils_advocate' || 'general')
  }, [id, threadType])

  const onQuerySelect = (query: string) => {
    append({
      role: 'user',
      content: query
    })
  }

  const onSubmit = (e: React.FormEvent<HTMLFormElement>, retrievedData?: string) => {
    e.preventDefault()
    setData(undefined)
    contextRef.current = retrievedData // Set context before submission
    handleSubmit(e)
  }

  return (
    <div className="flex flex-col w-full max-w-3xl mt-5 pt-5 pb-0 mx-auto h-full stretch" style={{ minHeight: '80vh' }}>
        <div className={cn("flex flex-col w-full h-full", messages.length ? "h-full" : "")}>
          <ChatMessages
            messages={messages}
            data={data}
            onQuerySelect={onQuerySelect}
            isLoading={isLoading}
            chatId={id}
          />
            <ChatPanel
              chatId={id}
              input={input}
              handleInputChange={handleInputChange}
              handleSubmit={onSubmit}
              isLoading={isLoading}
              messages={messages}
              setData={setData}
              setMessages={setMessages}
              stop={stop}
              query={query}
              append={append}
              currentAgent={currentAgent}
              setCurrentAgent={setCurrentAgent}
              threadType={threadType}
              searchMode={searchMode}
              setSearchMode={setSearchMode}
            />
        </div>
        <div className={cn("extra-modules-landing pb-20", messages.length ? "hidden" : "")}>
          <KPIndicators />
          <OurEvents />
          <RSSFeedComponent />
        </div>
      </div>
  )
}
