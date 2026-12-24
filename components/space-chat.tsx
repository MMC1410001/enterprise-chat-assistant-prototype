'use client'

import { createThread } from '@/lib/actions/space'
import { CHAT_ID } from '@/lib/constants'
import { useChat } from 'ai/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

export function SpaceChat({
  spaceId,
  onThreadCreating,
  onThreadCreated
}: {
  spaceId: string
  onThreadCreating?: () => void
  onThreadCreated?: (threadId: string) => void
}) {
  const router = useRouter()
  const [isCreatingThread, setIsCreatingThread] = useState(false)
  
  const {
    input,
    handleInputChange,
    isLoading,
    setMessages,
    stop,
    data,
    setData,
    append
  } = useChat({
    id: CHAT_ID,
    onError: error => {
      toast.error(`Error: ${error.message}`)
    },
    api: '/api/chat', // This won't actually be used since we're intercepting the submit
  })

  // Function to create a new thread when a message is submitted
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    
    if (!input.trim() || isCreatingThread) return
    
    try {
      setIsCreatingThread(true)
      onThreadCreating?.()
      
      // Use the input as the title (truncate if too long)
      const title = input.length > 60 
        ? `${input.substring(0, 57)}...` 
        : input
      
      // Create a new thread
      const thread = await createThread({
        title,
        spaceId
      })
      
      // Navigate to the new thread
      onThreadCreated?.(thread.id)
      router.push(`/spaces/${spaceId}/${thread.id}`)
    } catch (error) {
      console.error("Failed to create thread:", error)
      toast.error("Failed to create thread. Please try again.")
      setIsCreatingThread(false)
    }
  }

  // Create a custom version of the ChatPanel that doesn't float
  return (
    <div className="flex flex-col w-full">
      {/* Custom non-floating chat panel */}
      <form onSubmit={handleSubmit} className="w-full">
        <div className="relative flex flex-col w-full gap-2 bg-muted rounded-3xl border border-input">
          <textarea
            name="input"
            rows={2}
            placeholder="Ask a question to start a new thread..."
            spellCheck={false}
            value={input}
            onChange={handleInputChange}
            className="resize-none w-full min-h-12 bg-transparent border-0 px-4 py-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 rounded-t-3xl"
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                if (input.trim().length === 0) {
                  e.preventDefault()
                  return
                }
                e.preventDefault()
                // Cast e.target to HTMLTextAreaElement to access the form property
                const form = (e.target as HTMLTextAreaElement).form
                if (form) form.requestSubmit()
              }
            }}
          />

          {/* Bottom menu area - Matching your existing chat panel */}
          <div className="flex items-center justify-between p-3">
            <div className="flex items-center gap-2">
              {/* Model selector placeholder - similar to your existing chat panel */}
              <div className="flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-xs">
                <span>GPT-4</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chevron-down"><path d="m6 9 6 6 6-6"/></svg>
              </div>
              
              {/* Search mode toggle placeholder */}
              <div className="flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-xs">
                <span>Web Search</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-toggle-right"><rect width="20" height="12" x="2" y="6" rx="6" ry="6"/><circle cx="16" cy="12" r="2"/></svg>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-full h-8 w-8 border border-input bg-background hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-50"
                disabled={input.length === 0 || isCreatingThread}
              >
                {isCreatingThread ? (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    stroke="currentColor"
                  >
                    <path
                      d="M3.41345 10.7445C2.81811 10.513 2.52043 10.3972 2.43353 10.2304C2.35819 10.0858 2.35809 9.91354 2.43326 9.76886C2.51997 9.60195 2.8175 9.48584 3.41258 9.25361L20.3003 2.66327C20.8375 2.45364 21.1061 2.34883 21.2777 2.40616C21.4268 2.45596 21.5437 2.57292 21.5935 2.72197C21.6509 2.8936 21.5461 3.16219 21.3364 3.69937L14.7461 20.5871C14.5139 21.1822 14.3977 21.4797 14.2308 21.5664C14.0862 21.6416 13.9139 21.6415 13.7693 21.5662C13.6025 21.4793 13.4867 21.1816 13.2552 20.5862L10.6271 13.8282C10.5801 13.7074 10.5566 13.647 10.5203 13.5961C10.4881 13.551 10.4487 13.5115 10.4036 13.4794C10.3527 13.4431 10.2923 13.4196 10.1715 13.3726L3.41345 10.7445Z"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}