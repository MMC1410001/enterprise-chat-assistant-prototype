'use client'

import { retrieveSupabase } from '@/app/actions/retrieve-supabase'
import { cn } from '@/lib/utils'
import { Message } from 'ai'
import { Square } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import Textarea from 'react-textarea-autosize'
import DocumentUpload from './document-upload'
import { Greeting } from './greeting'
import AgentContainer from './modules/agent-container'
import { SearchModeToggle } from './search-mode-toggle'
import { Button } from './ui/button'
import SwitchToggle from './ui/switch-toggle'

interface ChatPanelProps {
  chatId: string,
  input: string
  handleInputChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void
  handleSubmit: (e: React.FormEvent<HTMLFormElement>) => void
  isLoading: boolean
  messages: Message[]
  setData: (data: any) => void
  setMessages: (messages: Message[]) => void
  query?: string
  stop: () => void
  append: (message: any) => void
  currentAgent: 'general' | 'finance' | 'one_finance' | 'devils_advocate'
  setCurrentAgent: (agent: 'general' | 'finance' | 'one_finance' | 'devils_advocate') => void,
  searchMode: string
  setSearchMode: (mode: string) => void
  threadType?: string
}

export function ChatPanel({
  chatId,
  input,
  handleInputChange,
  handleSubmit,
  isLoading,
  messages,
  setData,
  setMessages,
  query,
  stop,
  append,
  currentAgent,
  setCurrentAgent,
  searchMode,
  setSearchMode,
  threadType,
}: ChatPanelProps) {
  const [showEmptyScreen, setShowEmptyScreen] = useState(false)
  const router = useRouter()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const isFirstRender = useRef(true)
  const [isComposing, setIsComposing] = useState(false) // Composition state
  const [enterDisabled, setEnterDisabled] = useState(false) // Disable Enter after composition ends
  const [docInUse, setDocInUse] = useState<boolean>(false)

  useEffect(()=> {
    if (inputRef.current) {
      inputRef.current.focus()
    }
  }, [messages])
  const handleCompositionStart = () => setIsComposing(true)

  const handleCompositionEnd = () => {
    setIsComposing(false)
    setEnterDisabled(true)
    setTimeout(() => {
      setEnterDisabled(false)
    }, 300)
  }

  const handleNewChat = () => {
    setMessages([])
    router.push('/')
  }

  // if query is not empty, submit the query
  useEffect(() => {
    if (isFirstRender.current && query && query.trim().length > 0) {
      append({
        role: 'user',
        content: query
      })
      isFirstRender.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  async function submitHandler(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // console.log(chatId, ' chatId in chat panel')
    let contextIfAny;
    if(docInUse) {
      setData(undefined);

      const retrievedContext = await retrieveSupabase(input, chatId);
      if(retrievedContext) {
        contextIfAny = retrievedContext;
      } else {
        console.log('Could\'nt find any context')
      }
      // append({
      //   role: 'user',
      //   content: input
      // })
    }
    // @ts-ignore
    contextIfAny ? handleSubmit(e, contextIfAny) : handleSubmit(e);

  }

  return (
    <div
      className={cn(
        'mx-auto w-full',
        messages.length > 0
          ? 'sticky bottom-0 left-0 right-0 bg-background mt-auto pb-4'
          : 'sticky bottom-8 left-0 right-0 top-6 flex flex-col items-center justify-center h-full'
      )}
    >
      {messages.length === 0 && (
        <div className="mb-8">
          <Greeting />
        </div>
      )}
      <form
        onSubmit={submitHandler}
        className={cn(
          'max-w-3xl w-full mx-auto',
          // messages.length > 0 ? 'px-2 py-4' : 'px-6'
        )}
      >
        <div className="relative flex flex-col w-full gap-2 bg-muted rounded-3xl border border-input">
          <Textarea
            ref={inputRef}
            name="input"
            rows={2}
            maxRows={5}
            tabIndex={0}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            placeholder={currentAgent === 'finance' ? 'What finance topic can I help you explore today?' : 'Ask me anything'}
            spellCheck={false}
            value={input}
            className="resize-none w-full min-h-12 bg-transparent border-0 px-4 py-3 text-sm placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            onChange={e => {
              handleInputChange(e)
              setShowEmptyScreen(e.target.value.length === 0)
            }}
            onKeyDown={e => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !isComposing &&
                !enterDisabled && 
                !isLoading
              ) {
                if (input.trim().length === 0) {
                  e.preventDefault()
                  return
                }
                e.preventDefault()
                const textarea = e.target as HTMLTextAreaElement
                textarea.form?.requestSubmit()
              }
            }}
            onFocus={() => setShowEmptyScreen(true)}
            onBlur={() => setShowEmptyScreen(false)}
          />

          {/* Bottom menu area */}
          <div className="flex items-center justify-between p-3">
            <div className="flex items-center gap-2">
              {/* <ModelSelector /> */}
              {currentAgent === 'general' && (
                <>
                  <SearchModeToggle />
                  <DocumentUpload docInUse={docInUse} setDocInUse={setDocInUse} currentChatId={chatId}/>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type={isLoading ? 'button' : 'submit'}
                size={'icon'}
                variant={'outline'}
                className={cn(isLoading && 'animate-pulse', 'rounded-full cursor-pointer')}
                disabled={input.length === 0 && !isLoading}
                onClick={isLoading ? stop : undefined}
              >
                {isLoading ? <Square size={20} /> : (
                  <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  stroke="currentColor"
                  className='text-black dark:text-white hover:text-gray-600 dark:hover:text-gray-200'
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
              </Button>
            </div>
          </div>
        </div>
      </form>
      <AgentContainer currentAgent={currentAgent} setCurrentAgent={setCurrentAgent} threadType={threadType} />
    </div>
  )
}
