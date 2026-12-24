"use client";

import { ChatMessages } from '@/components/chat-messages';
import DocumentUpload from '@/components/document-upload';
import Icons from '@/components/icons';
import { Button } from '@/components/ui/button';
import SwitchToggle from '@/components/ui/switch-toggle';
import { Textarea } from '@/components/ui/textarea';
import { useFinanceAgent } from '@/lib/hooks/use-finance-agent';
import { cn } from '@/lib/utils';
import { generateId, Message } from 'ai';
import { Square } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useState } from 'react';

function FinanceAgentPage() {
    const { askFinanceAgent, loading, error } = useFinanceAgent();
    const [docInUse, setDocInUse] = useState<boolean>(false);
    const [input, setInput] = useState('')
    const [messages, setMessages] = useState<Message[]>([]); 
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [searchMode, setSearchMode] = useState(false);
    const { data: session } = useSession();

    async function handleSend() {
        if (!input.trim()) return;
        setIsLoading(true);
        setMessages([...messages, { id: generateId(), role: 'user', content: input }]);
        const response = await askFinanceAgent(input, messages);
        if (response?.answer) {
          setMessages(msgs => [
            ...msgs,
            { id: generateId(), role: 'assistant', content: response.answer }
          ]);
        }
        setInput('');
        setIsLoading(false);
    }

  return (
    <div 
        className="max-w-3xl flex flex-col p-4 mx-auto h-screen relative overflow-y-scroll w-full justify-between transition-all duration-200 ease-linear" 
        >
            <div className="chats-display flex items-end pb-5 pt-16">
                <ChatMessages
                    messages={messages}
                    data={undefined}
                    onQuerySelect={(e)=> console.log(e, ' onQuerySelect')}
                    isLoading={isLoading}
                    chatId={'threadId'}
                />
            </div>
        <div className="sticky w-full bottom-0 ">
        <div className='flex flex-col p-3 gap-4 bg-muted border rounded-xl shadow-lg'>
            <Textarea
                name="input"
                rows={2}
                tabIndex={0}
                disabled={isLoading}
                value={input}
                spellCheck={false}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                        setInput("");
                    }
                }}
                placeholder="Search anything related to Finance..."
                className="border-none resize-none w-full min-h-12 bg-transparent border-0 text-sm placeholder:text-muted-foreground outline-none focus:outline-none disabled:cursor-not-allowed disabled:opacity-50" 
            />
            <div className="options flex justify-between items-center">
            <div className="options flex items-center gap-2">
                <DocumentUpload docInUse={docInUse} setDocInUse={setDocInUse} currentChatId={'threadId'}/>
                <div className="flex gap-2">
                    <SwitchToggle
                        checked={searchMode}
                        onCheckedChange={setSearchMode}
                    />
                </div>
            </div>
            <Button
                type={isLoading ? 'button' : 'submit'}
                size={'icon'}
                variant={'outline'}
                className={cn(isLoading && 'animate-pulse', 'rounded-full cursor-pointer')}
                onClick={handleSend}
            >
                {isLoading ? <Square size={20} /> : (
                <Icons.MessageSendArrow />
                )}
            </Button>
            </div>
        </div>
        
        </div>
    </div>
  )
}

export default FinanceAgentPage