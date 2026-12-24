import { useState, useRef, useCallback, KeyboardEvent, ChangeEvent, useEffect } from 'react'

interface Command {
  name: string
  description: string
}

interface UseCommandInputProps {
  initialValue?: string
  commands?: Command[]
  isWaitingForResponse?: boolean
  onSubmit?: (value: string) => void
}

interface UseCommandInputReturn {
  commandInput: string
  setInput: (value: string) => void
  inputRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | any>
  showCommands: boolean
  filteredCommands: Command[]
  handleCommandInputChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement >) => void
  handleKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement >) => void
  handleCommandClick: (command: string) => void
  cursorPosition: number,
  commandInUse: string | boolean,
  resetCommandInuse: () => void
}

export function useCommandInput({
  initialValue = '',
  commands = [
    { name: '@generate', description: 'Generate content' },
    { name: '@summarize', description: 'Summarize text' },
    { name: '@query', description: 'Query information' }
  ],
  onSubmit
}: UseCommandInputProps = {}): UseCommandInputReturn {
  const [commandInput, setInput] = useState(initialValue)
  const [showCommands, setShowCommands] = useState(false)
  const [cursorPosition, setCursorPosition] = useState(0)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | any>(null)
  const [commandInUse, setCommandInUse] = useState<string | boolean>(false) // has to be one of the commands or else false

  const resetCommandInuse = () => setCommandInUse(false);

  // Handle input change with command detection
  const handleCommandInputChange = useCallback((e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setInput(e.target.value)
    setCursorPosition(e.target.selectionStart || 0)
    
    // Check if we should show command suggestions
    const value = e.target.value
    const lastAtSymbolIndex = value.lastIndexOf('@', e.target.selectionStart || 0)
    
    if (lastAtSymbolIndex !== -1) {
      const textAfterAt = value.substring(lastAtSymbolIndex, e.target.selectionStart || 0)
      // Only show commands if there's no space after @ and we're still in same word
      if (!textAfterAt.includes(' ') && textAfterAt.length <= 15) {
        setShowCommands(true)
        return
      }
    }
    
    setShowCommands(false)
  }, [])

  const insertCommand = useCallback((command: string) => {
    const beforeAt = commandInput.substring(0, commandInput.lastIndexOf('@', cursorPosition))
    const afterCursor = commandInput.substring(cursorPosition)
    setInput(`${beforeAt}${command} ${afterCursor}`)
    setShowCommands(false)
    setCommandInUse(command)
    
    // Focus back on input and position cursor after command
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus()
        const newPosition = beforeAt.length + command.length + 1
        inputRef.current.setSelectionRange(newPosition, newPosition)
      }
    }, 0)
  }, [commandInput, cursorPosition])

  // Handle keyboard navigation for commands
  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (showCommands && filteredCommands.length > 0) {
      if (e.key === 'Tab') {
        e.preventDefault()
        const command = filteredCommands[0].name
        insertCommand(command)
      } else if (e.key === 'Enter' && e.ctrlKey) {
        insertCommand(filteredCommands[0].name)
        e.preventDefault()
      } else if (e.key === 'Escape') {
        setShowCommands(false)
      }
    }

    // If Enter is pressed without Ctrl and we have a submit handler
    if (e.key === 'Enter' && !e.shiftKey && onSubmit && commandInput) {
      e.preventDefault()
      const trimmedInput = commandInput.trim()
      const matchedCommand = trimmedInput.includes('@') ? commands.find(cmd => trimmedInput.includes(cmd.name)) : null

      if (matchedCommand) {
        insertCommand(matchedCommand.name);
      } else {
        setCommandInUse(false)
      }
      onSubmit(commandInput)
      setInput('')
    }
  }, [showCommands, insertCommand, onSubmit, commandInput])

  // Handle command click
  const handleCommandClick = useCallback((command: string) => {
    insertCommand(command)
  }, [insertCommand])

  // Filter commands based on input
  const searchText = commandInput.substring(commandInput.lastIndexOf('@', cursorPosition) + 1, cursorPosition).toLowerCase()
  const filteredCommands = commands.filter(cmd => 
    cmd.name.toLowerCase().includes(searchText)
  )

  return {
    commandInput,
    setInput,
    inputRef,
    showCommands,
    filteredCommands,
    handleCommandInputChange,
    handleKeyDown,
    handleCommandClick,
    cursorPosition,
    commandInUse,
    resetCommandInuse
  }
}