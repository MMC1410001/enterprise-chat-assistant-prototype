"use client"

import { chatAction } from '@/app/actions/chat'
import { ChatMessages } from '@/components/chat-messages'
import DocumentUpload from '@/components/document-upload'
import Icons from '@/components/icons'
import { Button } from '@/components/ui/button'
import PrFaqWrapper from '@/components/wrappers/PrFAQWrapper'
import { useCommandInput } from "@/lib/hooks/use-command-input"
import { cn } from '@/lib/utils'
import { generateId, Message } from 'ai'
import { BookOpen, Globe, Square } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import Textarea from 'react-textarea-autosize'
// @ts-ignore
import { saveMarkdownOnly, saveSpaceChat } from '@/lib/actions/chat-db'
import { formatPRFAQDocumentInput } from '@/lib/utils/formatDocumentInput'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import TurndownService from 'turndown'
import SpacesHeader from './headers/spaces-header'
function PrFaqModule({
            threadId,
            spaceId,
            initialMessages,
            initialMarkdown,
            isOwner,
            spaceName,
            currentMarkdownVersion,
        }: {
            threadId: string,
            spaceId: string,
            initialMessages: Message[],
            initialMarkdown: string,
            isOwner: boolean,
            spaceName: string,
            currentMarkdownVersion?: number,
        }
    ) 
    {
    const [markdownContent, setMarkdownContent] = useState<string>(initialMarkdown ||'');
    const [docInUse, setDocInUse] = useState<boolean>(false);
    const [messages, setMessages] = useState<Message[]>(initialMessages || []); 
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isEditing, setIsEditing] = useState(false);
    const [toWebSearch, setToWebSearch] = useState<boolean>(false);
    const [toUseKB, setToUseKB] = useState<boolean>(false);
    const [isGeneratingPRFAQ, setIsGeneratingPRFAQ] = useState<boolean>(false);
    const { data: session } = useSession();

    const isFirstTimeGenerating = useMemo(()=> markdownContent == "", [markdownContent]);

    const {
        commandInput,
        inputRef,
        setInput,
        showCommands,
        filteredCommands,
        handleCommandInputChange,
        handleKeyDown,
        handleCommandClick,
        commandInUse,
        resetCommandInuse
      } = useCommandInput({
        initialValue: '',
        commands: [
          { name: '@generate', description: 'Generate content' },
        ],
        onSubmit: handleSubmit
      })

    async function saveChatToDB({ content, role, explicitMarkdown }: { content?: string, role?: string, explicitMarkdown?: string }) {
      if (!session?.user?.id) {
        const error = new Error('You must be logged in to save changes');
        toast.error(error.message);
        throw error;
      }

      if (!threadId || !spaceId) {
        const error = new Error('Thread or space information is missing');
        toast.error(error.message);
        throw error;
      }

      if (!isOwner) {
        const error = new Error('You do not have permission to save changes');
        toast.error(error.message);
        throw error;
      }
      
      try {
        // If we only have markdown content, use saveMarkdownOnly
        console.log(content,'Content present or not')
      if (explicitMarkdown && !content && !role) {
        const result= await saveMarkdownOnly(threadId, explicitMarkdown, session.user.id);
        return result;
      }

      const result = await saveSpaceChat({
          id: threadId, // Add required Chat properties
          createdAt: new Date(),
          userId: session.user.id,
          path: `${spaceId}/${threadId}`,
          messages: messages,
          threadId,
          spaceId,
          content: content || '',
          role: role || 'system',
          title: messages[0]?.content || 'New Thread',
          markdown: explicitMarkdown || markdownContent,
        }, session.user.id);

        if (!result) {
          throw new Error('Failed to save changes');
        }

        return result;
      } catch (error: any) {
        const message = error.message || 'Failed to save changes';
        toast.error(message);
        throw error;
      }
    }
    
    const turndownService = new TurndownService();
    async function chatWithPrFAQ({ updatedMessages, toWebSearch } : { updatedMessages: Message[], toWebSearch: boolean }) {
        setIsLoading(true);
        try {
            const assistantMessageId = generateId();
            setMessages(prev => [
              ...prev, 
              { 
                id: assistantMessageId, 
                role: 'assistant', 
                content: '' 
              }
            ]);

            const stream = await chatAction({
              spaceId,
              threadId,
              messages: updatedMessages.slice(-20),
              toWebSearch: isOwner ? toWebSearch : false,
              toUseKB: isOwner ? toUseKB : false,
              currentPRFAQ: turndownService.turndown(markdownContent),
            });
        
            const reader = stream.getReader();
            const decoder = new TextDecoder();
            let assistantContent = '';
        
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              
              assistantContent += decoder.decode(value, { stream: true });
              
              setMessages(prev => prev.map(msg => 
                msg.id === assistantMessageId 
                  ? { ...msg, content: assistantContent } 
                  : msg
              ));
            }
            await saveChatToDB({ content: assistantContent, role: 'assistant' }); // this needs to be saved only after the stream is ended
          } catch (error) {
            console.error('Error in chatWithPrFAQ:', error);
          } finally {
            setIsLoading(false);
          }
        }
    async function fetchPrFAQ({ commandInUse, webSearch, messages } : { commandInUse: string | boolean, webSearch: boolean, messages: Message[] }) {
      setIsLoading(true);
 
      if (!spaceId || !threadId) {
        throw new Error('Space ID and Thread ID are required');
      }

      const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
      // Enhanced debug logging
      
      // if (!process.env.NEXT_PUBLIC_API_USERNAME || !process.env.NEXT_PUBLIC_API_PASSWORD) {
      //   throw new Error('API credentials not configured in environment variables');
      // }
      
      // Fix potential encoding issues with btoa
      let authString;
      try {
        authString = btoa(`${process.env.NEXT_PUBLIC_API_USERNAME}:${process.env.NEXT_PUBLIC_API_PASSWORD}`);
      } catch (e) {
        console.error('Error encoding auth string:', e);
      }
      
      const headers = {
        'accept': 'application/json',
        'Content-Type': 'application/json',
        'x-space-id': spaceId,
        'x-thread-id': threadId,
        'x-command': String(commandInUse),
        'x-web-search': isOwner ? String(webSearch) : 'false',
        // 'Authorization': `Basic ${authString}`
      }
      try {
        if (isFirstTimeGenerating) {
          const response = await fetch(`${baseUrl}/api/v1/prfaq/generate`, { 
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
              messages: messages,
            })
          });
      
          if (!response.ok) {
            console.error('API Response:', {
              status: response.status,
              statusText: response.statusText,
              headers: Object.fromEntries([...response.headers.entries()]),
            });
            
            // Try to get more detailed error information
            try {
              const errorBody = await response.text();
              console.error('Error response body:', errorBody);
            } catch (err) {
              console.error('Could not read error response body:', err);
            }
            
            throw new Error(`Error fetching PrFAQ: ${response.statusText}`);
          }
      
          const data = await response.json();
          return data;
        } else {
          const response = await fetch(`${baseUrl}/api/v1/prfaq/modify`, { // modify endpoint to generate after first time
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
              messages: messages,
              currentPrFAQ: turndownService.turndown(markdownContent),
            })
          });
      
          if (!response.ok) {
            console.error('API Response (modify endpoint):', {
              status: response.status,
              statusText: response.statusText,
              headers: Object.fromEntries([...response.headers.entries()]),
            });
            
            // Try to get more detailed error information
            try {
              const errorBody = await response.text();
              console.error('Error response body:', errorBody);
            } catch (err) {
              console.error('Could not read error response body:', err);
            }
            
            return { response_to_user: "There was an error in generating the PRFAQ. Please check console for details." }
          }
      
          const data = await response.json();
          return data;
        }
    
      } catch (error) {
        console.error('Error in PR-FAQ API call:', error);
      } finally {
        setIsLoading(false);
        resetCommandInuse();
      }
    }

    async function handleSubmit (value: string) {
     
      if (isEditing) {
        toast.error('Save the Changes first!')
        return;
      }
      if (!commandInput.trim()) {
        console.log('No messages to send')
        return;
      } else if (commandInUse == "@generate") {
        
            const newMessage: Message = {
                id: generateId(),
                role: 'user',
                content: value
            };
            const updatedMessages = [...messages, newMessage]
            const updatedMessagesWithGenerating: Message[] = [...updatedMessages, { id: generateId(), role: 'assistant', content: isFirstTimeGenerating ? "Generating PRFAQ, scroll insta for a while!" : "Modifying PRFAQ..." }]
            setMessages(updatedMessagesWithGenerating);
            await saveChatToDB({ content: value, role: 'user' });
            await saveChatToDB({ content: isFirstTimeGenerating ? "Generating PRFAQ, scroll insta for a while!" : "Modifying PRFAQ...", role: 'assistant' });
            setIsGeneratingPRFAQ(true);
            setIsLoading(true);
            try {
              const res = await fetchPrFAQ({ commandInUse: commandInUse, webSearch: isOwner ? toWebSearch : false, messages: updatedMessages})
              setMarkdownContent(formatPRFAQDocumentInput(res.markdown_output));
              if (res.response_to_user) {
                  setMessages(previousMessages => [...previousMessages, { id: generateId(), role: 'assistant', content: res.response_to_user }]);
                  await saveChatToDB({ content: res.response_to_user, role: 'assistant', explicitMarkdown: formatPRFAQDocumentInput(res.markdown_output) })
              }
            } finally {
              setIsGeneratingPRFAQ(false);
              setIsLoading(false);

            }
      } else {
            const newMessage: Message = {
                id: generateId(),
                role: 'user',
                content: value
            };
            const updatedMessages = [...messages, newMessage];
            setMessages(updatedMessages);
            await saveChatToDB({ content: value, role: 'user' });
            await chatWithPrFAQ({ updatedMessages: updatedMessages, toWebSearch: isOwner ? toWebSearch : false })
      }
      if (inputRef.current) {
        setInput('');
        setTimeout(()=> inputRef.current.focus(), 0)
      }
    }

      useEffect(()=> { // had to use useEffect, :(
        if (commandInUse == '@generate' && isOwner) {
          setToWebSearch(true);
          setToUseKB(true);
        }
      }, [commandInUse, isOwner])

      const handleVersionRevert = (newContent: string) => {
        setMarkdownContent(newContent);
        toast.success('Successfully reverted to selected version');
      }

  return (
    //<div className="w-full h-full transition-all duration-200 ease-linear">
    <div className='w-full'>
        <SpacesHeader 
          spaceTitle={spaceName} 
          spaceId={spaceId}
          threadId={threadId}
          threadTitle={messages[0]?.content || "Thread"}
          isOwner={isOwner}
          threadType="PRFAQ"
          currentMarkdownVersion={currentMarkdownVersion}
          onVersionRevert={handleVersionRevert}
        />
        <PrFaqWrapper 
            paneEnabled = {true}
            threadId={threadId}
            currentMarkdownVersion={currentMarkdownVersion}
            isFirstTimeGenerating={isFirstTimeGenerating}
            leftPane={
                <div 
                  className="flex flex-col p-4 mx-auto h-screen relative overflow-y-scroll w-full justify-between transition-all duration-200 ease-linear" 
                  >
                      <div className="chats-display flex items-end pb-5 pt-16">
                        <ChatMessages
                          messages={messages}
                          data={undefined}
                          onQuerySelect={(e)=> console.log(e, ' onQuerySelect')}
                          isLoading={isLoading}
                          chatId={threadId}
                        />
                      </div>
                      <div className="sticky w-full bottom-0 ">
                        <div className='flex flex-col p-3 gap-4 bg-muted border rounded-xl shadow-lg'>
                          {!isOwner && (
                            <div className="text-sm text-muted-foreground text-center py-2 bg-background/80 rounded-lg">
                              View only mode - You cannot send messages in this thread
                            </div>
                          )}
                          <Textarea
                              ref={inputRef}
                              name="input"
                              rows={2}
                              maxRows={5}
                              tabIndex={0}
                              disabled={isLoading}
                              readOnly={!isOwner}
                              value={isOwner ? commandInput : ''}
                              spellCheck={false}
                              onChange={isOwner ? handleCommandInputChange : undefined}
                              onKeyDown={isOwner ? handleKeyDown : undefined}
                              placeholder={isOwner ? "Type @ for PRFAQ commands...":''} //"Type @ for commands..."
                              className="resize-none w-full min-h-12 bg-transparent border-0 text-sm placeholder:text-muted-foreground outline-none disabled:cursor-not-allowed disabled:opacity-50" 
                            />
                          <div className="options flex justify-between items-center">
                            <div className="options flex items-center gap-2">
                                <DocumentUpload docInUse={docInUse} setDocInUse={setDocInUse} currentChatId={threadId} disabled={!isOwner}/>
                                <button 
                                  disabled={!isOwner}
                                  onClick={()=> isOwner && setToWebSearch(!toWebSearch)}
                            
                                  className={cn('flex justify-center items-center gap-2 border rounded-full p-2 relative group',
                                    !isOwner ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                                    isOwner && toWebSearch ? 'bg-accent-blue border-accent-blue-border text-accent-blue-foreground' : 'bg-transparent border-zinc-300 dark:border-zinc-600 ')}
                                    >
                                    {!isOwner && (
                                      <div className="absolute opacity-0 group-hover:opacity-100 pointer-events-none bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 bg-background border text-foreground text-sm rounded-lg shadow-lg whitespace-nowrap z-50 transition-opacity duration-200 ease-in-out">
                                        {/* You are not the owner of this thread. You can only view. */}
                                      </div>
                                    )}
                                    <Globe />
                                </button>
                                <button
                                  disabled={!isOwner}
                                  onClick={()=> isOwner && setToUseKB(!toUseKB)}
                                  className={cn('select-none flex justify-center items-center gap-2 border rounded-full p-2 px-3 text-sm font-semibold relative group',
                                    !isOwner ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                                    isOwner && toUseKB ? 'bg-accent-blue border-accent-blue-border text-accent-blue-foreground' : 'bg-transparent border-zinc-300 dark:border-zinc-600 ')}
                                    >
                                    {!isOwner && (
                                      <div className="absolute opacity-0 group-hover:opacity-100 pointer-events-none bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 bg-background border text-foreground text-sm rounded-lg shadow-lg whitespace-nowrap z-50 transition-opacity duration-200 ease-in-out">
                                        {/* You are not the owner of this thread. You can only view. */}
                                      </div>
                                    )}
                                  <BookOpen /> acmefinance KB
                                </button>
                            </div>
                            <Button
                              type={isLoading ? 'button' : 'submit'}
                              size={'icon'}
                              variant={'outline'}
                              className={cn(isLoading && 'animate-pulse', 'rounded-full cursor-pointer')}
                              disabled={!isOwner || commandInput.length === 0 && !isLoading}
                              onClick={
                                isLoading ? ()=> {
                                  setIsLoading(false)
                                  resetCommandInuse(); 
                                  stop
                                } : 
                                () => handleSubmit(commandInput)
                              }
                            >
                              {isLoading ? <Square size={20} /> : (
                                <Icons.MessageSendArrow />
                              )}
                            </Button>
                          </div>
                        </div>
                        
                        
                        {showCommands && filteredCommands.length > 0 && (
                          <div className="absolute bottom-full mb-1 w-64 bg-secondary border rounded-lg shadow-lg p-1 flex flex-col gap-1">
                            {filteredCommands.map((cmd) => (
                              <div 
                                key={cmd.name}
                                className="px-3 py-2 cursor-pointer bg-zinc-600/10 hover:bg-background"
                                onClick={() => handleCommandClick(cmd.name)}
                              >
                                <div className="font-medium">{cmd.name}</div>
                                <div className="text-xs text-gray-500">{cmd.description}</div>
                              </div>
                            ))}
                            <div className="px-3 py-1 text-xs text-gray-500 border-t">
                              Press Tab to autocomplete
                            </div>
                          </div>
                        )}
                      </div>
                </div>
            }
            setInput={setInput}
            markdownContent={markdownContent}
            setMarkdownContent={setMarkdownContent}
            isGeneratingPRFAQ={isGeneratingPRFAQ}
            isEditing={isEditing}
            setIsEditing={setIsEditing}
            isOwner={isOwner}
            onSave={async (markdown) => {
              if (!markdown?.trim()) {
                toast.error('No content to save');
                return;
              }

              try {
                await saveChatToDB({ 
                  explicitMarkdown: markdown
                });
                toast.success('Changes saved successfully');
              } catch (error) {
                // Error is already handled in saveChatToDB
                return;
              }
            }}
        />
    </div>
  )
}

export default PrFaqModule