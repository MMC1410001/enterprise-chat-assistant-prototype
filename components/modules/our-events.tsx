import { Events } from '@/lib/types'
import { ChevronDown, ChevronUp } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

function OurEvents() {
  const [events, setEvents] = useState<Events[]>([])
  const [showAll, setShowAll] = useState(false)

  const INITIAL_COUNT = 3

  useEffect(() => {
    fetch('/api/v1/our-events')
      .then(response => response.json())
      .then(data => {
        setEvents(data)
      })
      .catch(error => console.error(error))
  }, [])

  if (events.length === 0) {
    return null
  }

  // Determine which events to display
  const visibleEvents = showAll ? events : events.slice(0, INITIAL_COUNT)

  return (
    <div className="py-2">
      <h2 className="text-lg font-bold mb-2">acmefinance Events</h2>
      <div className="flex flex-col gap-2">
        {visibleEvents.map((event: Events, index) => (
          <div
            key={event.id}
            className="event-item"
            style={{
              animation: `fadeIn 0.3s ease-in-out forwards`,
              animationDelay: `${index * 0.05}s`,
              opacity: 0,
              transform: 'translateY(10px)'
            }}
          >
            <Link
              className="flex justify-between hover:scale-[0.99] ease-in-out transform transition-all bg-muted border-2 border-accent hover:border-accent duration-700 text-primary/90 text-sm px-3 py-2 rounded-md "
              href={event.url as string}
              target="_blank"
            >
              <div className='flex flex-col gap-1'>
                <span>{event.title}</span>
                <span className="text-xs text-primary/50">
                  {event.description}
                </span>
              </div>
              <div className='text-xs text-primary/50'>
                {new Date(event.endTime).toLocaleDateString('en-IN', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                })}
              </div>
            </Link>
          </div>
        ))}
      </div>

      {events.length > INITIAL_COUNT && (
        <button
          className="mt-3 mx-auto text-center text-xs text-primary hover:text-primary/80 flex items-center font-medium transition-all hover:scale-105"
          onClick={() => setShowAll(!showAll)}
        >
          {showAll ? (
            <>
              Show less
              <ChevronUp className='w-6 h-6'/>
            </>
          ) : (
            <>
              Show more
              <ChevronDown className='w-6 h-6'/>
            </>
          )}
        </button>
      )}

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  )
}

export default OurEvents
