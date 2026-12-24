'use client'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { createSpace } from '@/lib/actions/space'
import { Link as LinkIcon, Paperclip, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

type SpaceMode = 'GENERAL' | 'PRFAQ'

export function CreateSpaceDialog() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [prfaqDialogOpen, setPrfaqDialogOpen] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [mode, setMode] = useState<SpaceMode>('PRFAQ')
  
  const resetForm = () => {
    setTitle('')
    setDescription('')
    setMode('PRFAQ')
    setPrfaqTopic('')
    setProblemStatement('')
    setSolution('')
    setThoughts('')
    setLinks([''])
    setFiles([])
  }
  
  // PRFAQ specific fields
  const [prfaqTopic, setPrfaqTopic] = useState('')
  const [problemStatement, setProblemStatement] = useState('')
  const [solution, setSolution] = useState('')
  const [thoughts, setThoughts] = useState('')
  const [links, setLinks] = useState<string[]>([''])
  const [files, setFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!title.trim()) {
      return
    }
    
    // If PRFAQ mode is selected, transition to PRFAQ dialog
    if (mode === 'PRFAQ') {
      setPrfaqDialogOpen(true) // Open PRFAQ dialog
      setOpen(false) // Close first dialog
      return
    }
    
    // For other modes, create the space directly
    await createSpaceWithData()
  }

  const handlePrfaqSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createSpaceWithData()
  }

  const createSpaceWithData = async () => {
    setIsCreating(true)

    try {
      if (!prfaqTopic.trim()) {
        toast.error('PRFAQ Topic is required')
        return
      }
      if (problemStatement.trim().length < 50) {
        toast.error('Problem statement must be at least 50 characters long')
        return
      }
      if (solution.trim().length < 50) {
        toast.error('Solution must be at least 50 characters long')
        return
      }

      // Prepare the data for space creation
      const spaceData: any = {
        name: title.trim(),
        description: description.trim(),
        mode
      }

      console.log("Preparing to create space:", spaceData)
      
      // Add PRFAQ specific data if in PRFAQ mode
      if (mode === 'PRFAQ') {
        spaceData.prfaqData = {
          prfaqTopic: prfaqTopic.trim(),
          problemStatement: problemStatement.trim(),
          solution: solution.trim(),
          thoughts: thoughts.trim(),
          links: links.filter(link => link.trim() !== '')
        }
        
        // Handle file uploads if there are any
        if (files.length > 0) {
          // We'll handle file uploads separately after space creation
          // Just noting the file names for now
          spaceData.prfaqData.fileNames = files.map(file => file.name)
        }
      }
      
      const space = await createSpace(spaceData)
      
      // If we have files and we're in PRFAQ mode, upload them
      if (mode === 'PRFAQ' && files.length > 0) {
        await uploadFiles(space.id)
      }
      
      // Close dialogs and navigate to the new space
      setPrfaqDialogOpen(false)
      setOpen(false)
      resetForm()
      router.push(`/spaces/${space.id}`)
      router.refresh()
    } catch (error) {
      console.error('Failed to create space:', error)
      toast.error('Failed to create space')
    } finally {
      setIsCreating(false)
    }
  }

  const uploadFiles = async (spaceId: string) => {
    if (files.length === 0) return
    
    const formData = new FormData()
    
    // Append all files to the form data
    files.forEach(file => {
      formData.append('file', file)
    })
    
    try {
      // Use the new space-documents endpoint instead of embed
      const response = await fetch("/api/v1/space-documents", {
        method: "POST",
        body: formData,
        headers: {
          "X-Space-ID": spaceId,
        },
      })
      
      if (!response.ok) {
        throw new Error(`Failed to upload files: ${response.statusText}`)
      }
      
      const result = await response.json()
      
      if (!result.success) {
        throw new Error('File upload failed')
      }
      
      // Show summary of results
      if (result.totalFailed > 0) {
        toast.warning(`Uploaded ${result.totalProcessed} file${result.totalProcessed !== 1 ? 's' : ''}, ${result.totalFailed} failed`)
      } else {
        toast.success(`Successfully uploaded ${result.totalProcessed} file${result.totalProcessed !== 1 ? 's' : ''}`)
      }
    } catch (error: any) {
      console.error('Error uploading files:', error)
      toast.error(error.message || 'Error uploading files')
    }
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = event.target.files
    if (!selectedFiles || selectedFiles.length === 0) return
    
    // Convert FileList to array and limit to 4 files
    const MAX_FILES = 4
    const newFiles = Array.from(selectedFiles).slice(0, MAX_FILES)
    
    if (selectedFiles.length > MAX_FILES) {
      toast.warning(`Only the first ${MAX_FILES} files will be processed`)
    }
    
    // Check if adding these files would exceed the limit
    if (files.length + newFiles.length > MAX_FILES) {
      toast.warning(`You can only attach up to ${MAX_FILES} files. Some files were not added.`)
      // Only add files up to the limit
      const remainingSlots = MAX_FILES - files.length
      setFiles([...files, ...newFiles.slice(0, remainingSlots)])
    } else {
      setFiles([...files, ...newFiles])
    }
  }

  const removeFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index))
  }

  const addLinkField = () => {
    setLinks([...links, ''])
  }

  const updateLink = (index: number, value: string) => {
    const newLinks = [...links]
    newLinks[index] = value
    setLinks(newLinks)
  }

  const removeLink = (index: number) => {
    if (links.length > 1) {
      setLinks(links.filter((_, i) => i !== index))
    } else {
      // If it's the last link, just clear it
      setLinks([''])
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(newOpen) => {
        if (!newOpen) resetForm()
        setOpen(newOpen)
      }}>
        <DialogTrigger asChild>
          <Button variant="outline" size="icon" className="h-5 w-5 p-0 rounded-sm">
            <Plus className="h-3 w-3" />
            <span className="sr-only">New Space</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create new space</DialogTitle>
            <DialogDescription>
              Create a space to organize your conversations and collaborate with others.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="title">Space Title <span className="text-red-500">*</span></Label>
                <Input
                  id="title"
                  placeholder="Space title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="What is this space about?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="resize-none"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="mode">Space Mode</Label>
                <Select
                  value={mode}
                  onValueChange={(value) => setMode(value as SpaceMode)}
                >
                  <SelectTrigger id="mode">
                    <SelectValue placeholder="Select mode" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GENERAL">Generic chat</SelectItem>
                    <SelectItem value="PRFAQ">PRFAQ - Problem/Solution format</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isCreating || !title.trim()}>
                {mode === 'PRFAQ' ? 'Continue' : (isCreating ? 'Creating...' : 'Create Space')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Second dialog for PRFAQ specific inputs */}
      <Dialog open={prfaqDialogOpen} onOpenChange={(newOpen) => {
        if (!newOpen) resetForm()
        setPrfaqDialogOpen(newOpen)
      }}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>PRFAQ Details</DialogTitle>
            <DialogDescription>
              Provide additional information for your PRFAQ space.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePrfaqSubmit} className="grid gap-6">
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label>PRFAQ Topic <span className="text-red-500">*</span></Label>
                <Input
                  placeholder="Enter the topic for this PRFAQ"
                  value={prfaqTopic}
                  onChange={(e) => setPrfaqTopic(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label>Problem Statement <span className="text-red-500">*</span></Label>
                <Textarea
                  id="problemStatement"
                  placeholder="Describe the problem you're addressing"
                  value={problemStatement}
                  onChange={(e) => setProblemStatement(e.target.value)}
                  className="resize-none"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label>Solution <span className="text-red-500">*</span></Label>
                <Textarea
                  placeholder="Describe your solution"
                  value={solution}
                  onChange={(e) => setSolution(e.target.value)}
                  className="resize-none"
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label>Your Thoughts</Label>
                <Textarea
                  placeholder="Share your thoughts or additional context about this topic"
                  value={thoughts}
                  onChange={(e) => setThoughts(e.target.value)}
                  className="resize-none"
                />
              </div>
              
              {/* File attachment section */}
              <div className="grid gap-2">
                <Label>File Attachments (Max 4)</Label>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => fileInputRef.current?.click()}
                      disabled={files.length >= 4}
                      className="flex items-center gap-2"
                    >
                      <Paperclip className="h-4 w-4" />
                      Attach Files
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx"
                      hidden
                      multiple
                      onChange={handleFileChange}
                      disabled={files.length >= 4}
                    />
                    <span className="text-xs text-muted-foreground">
                      {files.length}/4 files attached
                    </span>
                  </div>
                  
                  {/* Display attached files */}
                  {files.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {files.map((file, index) => (
                        <div key={index} className="flex items-center justify-between bg-muted p-2 rounded-md">
                          <span className="text-sm truncate max-w-[300px]">{file.name}</span>
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => removeFile(index)}
                            className="h-6 w-6 p-0"
                          >
                            &times;
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              
              {/* Links section */}
              <div className="grid gap-2">
                <Label>Links</Label>
                {links.map((link, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      placeholder="https://example.com"
                      value={link}
                      onChange={(e) => updateLink(index, e.target.value)}
                      className="flex-1"
                    />
                    <Button 
                      type="button" 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => removeLink(index)}
                      className="h-8 w-8 p-0"
                    >
                      &times;
                    </Button>
                  </div>
                ))}
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={addLinkField}
                  className="mt-2 flex items-center gap-2"
                >
                  <LinkIcon className="h-4 w-4" />
                  Add Link
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => {
                  setPrfaqDialogOpen(false)
                  setOpen(true)
                }}
                disabled={isCreating}
              >
                Back
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? 'Creating...' : 'Create Space'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}