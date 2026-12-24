import { cn } from '@/lib/utils'
import { JSONValue, Message } from 'ai'
import { ArrowUp } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { RenderMessage } from './render-message'
import { ToolSection } from './tool-section'
import { Spinner } from './ui/spinner'

interface ChatMessagesProps {
  messages: Message[]
  data: JSONValue[] | undefined
  onQuerySelect: (query: string) => void
  isLoading: boolean
  chatId?: string
}

export function ChatMessages({
  messages,
  data,
  onQuerySelect,
  isLoading,
  chatId
}: ChatMessagesProps) {
  const [openStates, setOpenStates] = useState<Record<string, boolean>>({})
  const manualToolCallId = 'manual-tool-call'

  // Add ref for the messages container
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const prevMessagesLengthRef = useRef<number>(0)
  const prevIsLoadingRef = useRef<boolean>(false)
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isManualScrollRef = useRef<boolean>(false)

  // Scroll to bottom for new user messages
  const scrollToBottom = () => {
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current)
    }

    // Set manual scroll flag to prevent recursive scroll triggers
    isManualScrollRef.current = true
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })

    // Reset the manual scroll flag after animation completes
    scrollTimeoutRef.current = setTimeout(() => {
      isManualScrollRef.current = false
    }, 300)
  }

  // Check if the last user message is within the top viewport
  const isLastUserMessageInTopView = () => {
    if (!messages.length) return false

    // Find the last user message
    const lastUserMessageIndex = [...messages]
      .reverse()
      .findIndex(msg => msg.role === 'user')

    if (lastUserMessageIndex === -1) return false

    const lastUserMessage = messages[messages.length - 1 - lastUserMessageIndex]
    const messageElement = messageRefs.current[lastUserMessage.id]

    if (!messageElement) return false

    const rect = messageElement.getBoundingClientRect()
    return rect.top >= 0 && rect.top <= window.innerHeight * 0.4
  }

  // Ensure the last user message is visible when generation starts or ends
  const scrollToEnsureUserMessageVisible = () => {
    if (isManualScrollRef.current) return // Skip if manual scroll is in progress

    if (!messages.length) return

    // Find the last user message
    const lastUserMessageIndex = [...messages]
      .reverse()
      .findIndex(msg => msg.role === 'user')

    if (lastUserMessageIndex === -1) return

    const lastUserMessage = messages[messages.length - 1 - lastUserMessageIndex]
    const messageElement = messageRefs.current[lastUserMessage.id]

    if (!messageElement) return

    // Only scroll if not already in view
    if (!isLastUserMessageInTopView()) {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }

      isManualScrollRef.current = true
      messageElement.scrollIntoView({ behavior: 'smooth', block: 'start' })

      scrollTimeoutRef.current = setTimeout(() => {
        isManualScrollRef.current = false
      }, 300)
    }
  }

  // Handle changes to messages and loading state
  useEffect(() => {
    // New user message added - scroll to show it
    if (
      messages.length > prevMessagesLengthRef.current &&
      messages[messages.length - 1]?.role === 'user'
    ) {
      scrollToBottom()
    }
    // Loading state changed - ensure user message visible
    else if (isLoading !== prevIsLoadingRef.current) {
      // Add a small delay to avoid conflicts with other scroll operations
      setTimeout(() => {
        scrollToEnsureUserMessageVisible()
      }, 50)
    }

    // Update refs
    prevMessagesLengthRef.current = messages.length
    prevIsLoadingRef.current = isLoading
  }, [messages, isLoading])

  // When chat ID changes (switching chats), scroll to bottom
  useEffect(() => {
    if (chatId) {
      scrollToBottom()
    }
  }, [chatId])

  useEffect(() => {
    const lastMessage = messages[messages.length - 1]
    if (lastMessage?.role === 'user') {
      setOpenStates({ [manualToolCallId]: true })
    }
  }, [messages])

  // Clean up any timeouts when component unmounts
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  // get last tool data for manual tool call
  const lastToolData = useMemo(() => {
    if (!data || !Array.isArray(data) || data.length === 0) return null

    const lastItem = data[data.length - 1] as {
      type: 'tool_call'
      data: {
        toolCallId: string
        state: 'call' | 'result'
        toolName: string
        args: string
      }
    }

    if (lastItem.type !== 'tool_call') return null

    const toolData = lastItem.data
    return {
      state: 'call' as const,
      toolCallId: toolData.toolCallId,
      toolName: toolData.toolName,
      args: toolData.args ? JSON.parse(toolData.args) : undefined
    }
  }, [data])

  if (!messages.length) return null

  const lastUserIndex =
    messages.length -
    1 -
    [...messages].reverse().findIndex(msg => msg.role === 'user')

  const showLoading = isLoading && messages[messages.length - 1].role === 'user'

  const getIsOpen = (id: string) => {
    const baseId = id.endsWith('-related') ? id.slice(0, -8) : id
    const index = messages.findIndex(msg => msg.id === baseId)
    return openStates[id] ?? index >= lastUserIndex
  }

  const handleOpenChange = (id: string, open: boolean) => {
    setOpenStates(prev => ({
      ...prev,
      [id]: open
    }))
  }

  const scrollToTop = () => {
    messagesContainerRef.current?.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }


  return (
    <div
      ref={messagesContainerRef}
      className="chat_wrapper relative mx-auto px-4 w-full overflow-y-auto max-h-[calc(100vh-200px)]"
    >
      <div className={cn('fixed bottom-10 right-10 z-50 cursor-pointer bg-primary/10 rounded-full p-2 border shadow', messages.length > 2 ? 'block' : 'hidden')} onClick={scrollToTop} > <ArrowUp size={24} /> </div>
      {messages.map(message => (
        <div
          key={message.id}
          className="mb-4 flex flex-col gap-4"
          ref={el => { messageRefs.current[message.id] = el }}
        >
          <RenderMessage
            message={message}
            messageId={message.id}
            getIsOpen={getIsOpen}
            onOpenChange={handleOpenChange}
            onQuerySelect={onQuerySelect}
            chatId={chatId}
          />
        </div>
      ))}
      {showLoading &&
        (lastToolData ? (
          <ToolSection
            key={manualToolCallId}
            tool={lastToolData}
            isOpen={getIsOpen(manualToolCallId)}
            onOpenChange={open => handleOpenChange(manualToolCallId, open)}
          />
        ) : (
          <Spinner />
        ))}
      <div ref={messagesEndRef} /> {/* Add empty div as scroll anchor */}
    </div>
  )
}
