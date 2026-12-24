'use client'

import { createThread } from '@/lib/actions/space'
import { useRouter } from 'next/navigation'
import React from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

// This component acts as a wrapper to integrate with the existing chat panel
// It intercepts the submit action to create a new thread instead of sending a message
export function SpaceChatWrapper({
  spaceId,
  onThreadCreating,
  onThreadCreated,
  children
}: {
  spaceId: string
  onThreadCreating?: () => void
  onThreadCreated?: (threadId: string) => void
  children: React.ReactNode
}) {
  const router = useRouter()
  const [isCreatingThread, setIsCreatingThread] = useState(false)

  // Function to create a new thread when a message is submitted
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>, input: string) => {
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

  // Clone the child element and inject our custom props
  const childrenWithProps = React.Children.map(children, child => {
    if (React.isValidElement(child)) {
      return React.cloneElement(child, {
        // @ts-ignore - we're adding custom props
        customSubmitHandler: handleSubmit,
        isSubmitting: isCreatingThread,
        submitButtonText: isCreatingThread ? "Creating..." : "Create Thread",
        placeholderText: "Ask a question to start a new thread..."
      })
    }
    return child
  })

  return <>{childrenWithProps}</>
}