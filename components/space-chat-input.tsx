'use client'

import { Loader2, Send } from 'lucide-react'
import { Button } from './ui/button'

interface SpaceChatInputProps {
  onSubmit: () => void
  isLoading?: boolean
  placeholder?: string
}

export function SpaceChatInput({ 
  onSubmit, 
  isLoading = false, 
  placeholder = "Ask a question or start a new thread..." 
}: SpaceChatInputProps) {
  return (
    <div className="relative">
      <div className="relative flex items-center">
        <input 
          type="text" 
          placeholder={placeholder} 
          disabled={isLoading}
          className="w-full px-4 py-3 pr-12 rounded-xl border border-input bg-background shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          onClick={onSubmit} // Simply trigger the onSubmit function when clicked
          readOnly // Make it read-only since we're just using it as a button
        />
        <Button 
          type="button" 
          size="icon" 
          className="absolute right-2 rounded-lg"
          disabled={isLoading}
          onClick={onSubmit}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  )
}