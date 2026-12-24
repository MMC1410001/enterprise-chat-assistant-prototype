import { Button } from '@/components/ui/button'
import { ArrowRight } from 'lucide-react'

const exampleMessages = [
  {
    heading: 'Who is a Financial Advisor?',
    message: 'Who is a Financial Advisor?'
  },
  {
    heading: 'Write me a PR/FAQ for a Tax Planner AI Bot',
    message: 'Write me a PR/FAQ for a Tax Planner AI Bot'
  },
  {
    heading: 'HPX vs IEX Stock comparison',
    message: 'HPX vs IEX Stock comparison'
  },
  {
    heading: 'Summary: https://api.example.com/pdf/2501.05707',
    message: 'Summary: https://api.example.com/pdf/2501.05707'
  }
]
export function EmptyScreen({
  submitMessage,
  className
}: {
  submitMessage: (message: string) => void
  className?: string
}) {
  return (
    <div className={`mx-auto w-full transition-all ${className}`}>
      <div className="bg-background p-2">
        <div className="mt-2 flex flex-col items-start space-y-2 mb-4">
          {exampleMessages.map((message, index) => (
            <Button
              key={index}
              variant="link"
              className="h-auto p-0 text-base"
              name={message.message}
              onClick={async () => {
                submitMessage(message.message)
              }}
            >
              <ArrowRight size={16} className="mr-2 text-muted-foreground" />
              {message.heading}
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}
