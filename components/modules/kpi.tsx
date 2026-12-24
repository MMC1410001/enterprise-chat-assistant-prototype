import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useEffect, useState } from 'react'

export default function KPIndicators() {
  const [kpi, setKpi] = useState<any>(null)
  const [isFetchingEvents, setIsFetchingEvents] = useState(false)

  useEffect(() => {
    setIsFetchingEvents(true)
    fetch('/api/v1/kpi')
      .then(response => response.json())
      .then(data => {
        setKpi(data.data)
      })
      .catch(error => {
        console.error('Error fetching events:', error)
      })
      .finally(() => {
        setIsFetchingEvents(false)
      })
  }, [])

  const generateTrendGraph = (isPositive: boolean) => {
    const color = isPositive ? 'green' : 'red'
    const points =
      '0,20 5,15 10,18 15,10 20,12 25,8 30,15 35,12 40,18 45,15 50,20'
    return (
      <svg
        className="absolute bottom-0 -right-16 opacity-20"
        viewBox="0 0 20 20"
        width="inherit"
        height="20"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points={points} />
      </svg>
    )
  }

  return (
    <div className="py-6">
      <h2 className="text-lg font-bold mb-4 sr-only">
        Key Performance Indicators
      </h2>
      <div className={cn('grid gap-4 grid-cols-2 md:grid-cols-3')}>
        {isFetchingEvents
          ? Array.from({ length: 3 }).map((_, i) => (
              <Skeleton
                key={i}
                className="w-full h-32 rounded-md animate-pulse"
              />
            ))
          : kpi?.map((item: any, index: number) => {
              const growth = item.mtd - item.previous_month
              const isPositive = growth >= 0
              const trendGraph = generateTrendGraph(isPositive)
              const growthColorClass = isPositive
                ? 'text-green-500'
                : 'text-red-500'
              const growthPercentage =
                item.previous_month !== 0
                  ? ((growth / item.previous_month) * 100).toFixed(1)
                  : growth > 0
                  ? '100'
                  : '0'

              return (
                <Card
                  key={index}
                  className="p-3 shadow-sm rounded-xl flex flex-col h-24 relative"
                >
                  <span className="block text-xs uppercase tracking-wide text-gray-500 mb-1">
                    {item.Metrics}
                  </span>

                  <div className="text-2xl font-bold">{item.total}</div>

                  <div className="w-full flex flex-row items-end justify-between mt-1">
                    {trendGraph}
                    <span className={`text-xs ${growthColorClass}`}>
                      {growthPercentage}%
                    </span>
                  </div>
                </Card>
              )
            })}
      </div>
    </div>
  )
}
