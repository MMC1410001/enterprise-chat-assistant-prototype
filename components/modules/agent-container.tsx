import { cn } from '@/lib/utils'
import { Bot, Brain, ReceiptIndianRupee } from 'lucide-react'
import { Card } from '../ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '../ui/tooltip'

const availableAgents = [
  { name: 'General Agent', id: '0', icon: Bot, key: 'general', released: true },
  { name: 'Finance Agent', id: '1', icon: ReceiptIndianRupee, key: 'finance', released: true },
  {
    name: 'acmefinance',
    id: '2',
    icon: Brain,
    key: 'one_finance',
    released: true
  },
  {
    name: "Devil's Advocate",
    id: '3',
    icon: Brain,
    key: 'devils_advocate',
    released: false
  }
]

function AgentContainer({
  currentAgent,
  setCurrentAgent,
  threadType
}: {
  currentAgent: 'general' | 'finance' | 'one_finance' | 'devils_advocate'
  setCurrentAgent: (
    agent: 'general' | 'finance' | 'one_finance' | 'devils_advocate'
  ) => void
  threadType?: string
}) {
  return (
    <TooltipProvider>
      <div className="pb-4 pt-4 flex gap-x-3 w-full">
        {availableAgents.map(agent => (
          <Tooltip key={`tooltip-${agent.key}`}>
            <TooltipTrigger asChild>
              <Card
                onClick={
                  !agent.released
                    ? undefined
                    : () =>
                        setCurrentAgent(
                          agent.key as
                            | 'general'
                            | 'finance'
                            | 'one_finance'
                            | 'devils_advocate'
                        )
                }
                className={cn(
                  'cursor-pointer w-full flex flex-row items-center gap-2 rounded-full px-3 py-2 font-semibold text-sm border',
                  agent.key === currentAgent
                    ? 'border-blue-300 bg-blue-300/10'
                    : 'border-secondary',
                  !agent.released 
                    ? 'opacity-50 cursor-not-allowed' 
                    : ''
                )}
                key={agent.key}
              >
                <agent.icon />
                {agent.name}
              </Card>
            </TooltipTrigger>
            {!agent.released && (
              <TooltipContent>
                <p>Yet to be released</p>
              </TooltipContent>
            )}
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  )
}

export default AgentContainer
