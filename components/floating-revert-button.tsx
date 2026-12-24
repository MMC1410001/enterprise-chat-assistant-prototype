"use client"

import { Button } from "@/components/ui/button"
import { RotateCcw } from "lucide-react"

interface FloatingRevertButtonProps {
  isReverting: boolean
  onClick: () => void
}

export function FloatingRevertButton({
  isReverting,
  onClick
}: FloatingRevertButtonProps) {
  return (
    <div className="fixed bottom-8 right-8 z-50">
      <Button
        variant="default"
        size="lg"
        onClick={onClick}
        disabled={isReverting}
        className="flex items-center gap-2 shadow-lg"
      >
        <RotateCcw className="size-4" />
        {isReverting ? 'Reverting...' : 'Revert to This Version'}
      </Button>
    </div>
  )
}

export default FloatingRevertButton
