'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

export function Greeting() {
  const { data: session } = useSession()
  const [greeting, setGreeting] = useState('')
  const [userName, setUserName] = useState('')

  useEffect(() => {
    // Get the current hour
    const currentHour = new Date().getHours()
    
    // Determine the appropriate greeting based on the time of day
    let timeGreeting = 'Hello'
    if (currentHour >= 5 && currentHour < 12) {
      timeGreeting = 'Good Morning'
    } else if (currentHour >= 12 && currentHour < 18) {
      timeGreeting = 'Good Afternoon'
    } else {
      timeGreeting = 'Good Evening'
    }
    
    setGreeting(timeGreeting)
    
    // Get the user's first name if available
    if (session?.user?.name) {
      const firstName = String(session.user.name).split(' ')[0]
      setUserName(firstName)
    }
  }, [session])

  return (
    <div className="text-center">
      <h1 className="text-2xl font-bold mb-2">
        {greeting}{userName ? `, ${userName}` : ''}
      </h1>
      <p className="text-muted-foreground">How can I help you?</p>
    </div>
  )
}