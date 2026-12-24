'use client'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/lib/hooks/use-toast'
import { Link as LinkIcon, Loader2, Plus, Save, X } from 'lucide-react'
import { useRef, useState } from 'react'

interface SpaceEditDialogProps {
  isOpen: boolean
  onClose: () => void
  spaceId: string
  initialData: {
    prfaqTopic?: string
    problemStatement?: string
    solution?: string
    thoughts?: string
    links?: string[]
  }
  onSuccess: () => void
}

export function SpaceEditDialog({ isOpen, onClose, spaceId, initialData, onSuccess }: SpaceEditDialogProps) {
  const [activeTab, setActiveTab] = useState('topic')
  const [prfaqTopic, setPrfaqTopic] = useState(initialData.prfaqTopic || '')
  const [problemStatement, setProblemStatement] = useState(initialData.problemStatement || '')
  const [solution, setSolution] = useState(initialData.solution || '')
  const [thoughts, setThoughts] = useState(initialData.thoughts || '')
  const [links, setLinks] = useState<string[]>(initialData.links || [])
  const [newLink, setNewLink] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(false)
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])

  const handleAddLink = () => {
    if (newLink.trim() === '') return
    setLinks([...links, newLink.trim()])
    setNewLink('')
  }

  const handleRemoveLink = (index: number) => {
    const updatedLinks = [...links]
    updatedLinks.splice(index, 1)
    setLinks(updatedLinks)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files)
      setFiles(prevFiles => [...prevFiles, ...newFiles])
      // Reset the input to allow selecting the same file again
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleRemoveFile = (index: number) => {
    const updatedFiles = [...files]
    updatedFiles.splice(index, 1)
    setFiles(updatedFiles)
  }

  const handleSave = async () => {
    if (!spaceId) return

    setIsSubmitting(true)

    try {
      // Prepare space details data
      const spaceDetailsData = {
        spaceId,
        details: {
          prfaqTopic,
          problemStatement,
          solution,
          thoughts
        },
        links
      }

      // If there are files to upload, use the documents API with space details included
      if (files.length > 0) {
        setUploadProgress(true)
        
        try {
          // Create FormData for files and include space details
          const formData = new FormData()
          
          // Add files to FormData
          files.forEach((file, index) => {
            formData.append(`file-${index}`, file)
          })
          
          // Add space details as JSON string
          formData.append('spaceDetails', JSON.stringify(spaceDetailsData))
  
          // Call the combined API endpoint
          const response = await fetch('/api/v1/space-documents', {
            method: 'POST',
            headers: { 'X-Space-ID': spaceId },
            body: formData,
          })
  
          const result = await response.json()
          if (!result.success) {
            throw new Error(result.error || 'Failed to save changes')
          }
          
          // Show success toast for combined operation
          toast({
            title: 'Changes saved',
            description: `Your changes have been saved with ${files.length} file${files.length !== 1 ? 's' : ''} uploaded.`,
          })
          
          // Clear files after successful upload
          setFiles([])
        } catch (error: any) {
          throw new Error(error.message || 'Failed to save changes')
        } finally {
          setUploadProgress(false)
        }
      } else {
        // If no files, just update space details
        const response = await fetch('/api/v1/space-details', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(spaceDetailsData),
        })
  
        const result = await response.json()
  
        if (!result.success) {
          throw new Error(result.error || 'Failed to update space details')
        }
  
        toast({
          title: 'Changes saved',
          description: 'Your changes have been successfully saved.',
        })
      }

      onSuccess()
      onClose()
    } catch (error: any) {
      toast({
        title: 'Save failed',
        description: error.message || 'Failed to save changes',
        variant: 'destructive',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Space Details</DialogTitle>
          <DialogDescription>
            Update the problem statement, solution, or add files and links to this space.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="grid grid-cols-5 mb-4">
            <TabsTrigger value="topic">Topic</TabsTrigger>
            <TabsTrigger value="problem">Problem</TabsTrigger>
            <TabsTrigger value="solution">Solution</TabsTrigger>
            <TabsTrigger value="files">Files</TabsTrigger>
            <TabsTrigger value="links">Links</TabsTrigger>
          </TabsList>

          <TabsContent value="topic" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prfaqTopic">PRFAQ Topic</Label>
              <Input
                id="prfaqTopic"
                placeholder="Enter the topic for this PRFAQ"
                value={prfaqTopic}
                onChange={(e) => setPrfaqTopic(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thoughts">Your Thoughts</Label>
              <Textarea
                id="thoughts"
                placeholder="Share your thoughts or additional context about this topic"
                value={thoughts}
                onChange={(e) => setThoughts(e.target.value)}
                className="min-h-[200px]"
                disabled={isSubmitting}
              />
            </div>
          </TabsContent>

          <TabsContent value="problem" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="problemStatement">Problem Statement</Label>
              <Textarea
                id="problemStatement"
                placeholder="Describe the problem this space addresses..."
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                className="min-h-[200px]"
              />
            </div>
          </TabsContent>

          <TabsContent value="solution" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="solution">Solution</Label>
              <Textarea
                id="solution"
                placeholder="Describe the solution to the problem..."
                value={solution}
                onChange={(e) => setSolution(e.target.value)}
                className="min-h-[200px]"
              />
            </div>
          </TabsContent>

          <TabsContent value="files" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="file-upload">Upload Files</Label>
              <Input 
                ref={fileInputRef} 
                id="file-upload" 
                type="file" 
                multiple 
                onChange={handleFileChange}
                disabled={isSubmitting}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Select multiple files to upload. All files will be uploaded when you save changes.
              </p>
            </div>
            
            <div className="space-y-2 mt-4">
              <div className="flex items-center justify-between">
                <Label>Selected Files ({files.length})</Label>
                {uploadProgress && (
                  <div className="flex items-center text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    Uploading...
                  </div>
                )}
              </div>
              
              {files.length === 0 ? (
                <p className="text-sm text-muted-foreground">No files selected yet.</p>
              ) : (
                <div className="space-y-2 max-h-[200px] overflow-y-auto">
                  {files.map((file, index) => (
                    <div key={index} className="flex items-center justify-between bg-muted p-2 rounded-md">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <span className="text-sm truncate">{file.name}</span>
                        <span className="text-xs text-muted-foreground">({(file.size / 1024).toFixed(1)} KB)</span>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleRemoveFile(index)}
                        className="h-8 w-8 p-0"
                        disabled={isSubmitting}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="links" className="space-y-4">
            <div className="space-y-4">
              <div>
                <Label htmlFor="newLink">Add a new link</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    id="newLink"
                    placeholder="https://example.com"
                    value={newLink}
                    onChange={(e) => setNewLink(e.target.value)}
                    disabled={isSubmitting}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newLink.trim() !== '') {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                  />
                  <Button 
                    onClick={handleAddLink} 
                    disabled={!newLink.trim() || isSubmitting}
                    size="sm"
                    type="button"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Current Links</Label>
                {links.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No links added yet.</p>
                ) : (
                  <div className="space-y-2">
                    {links.map((link, index) => (
                      <div key={index} className="flex items-center justify-between bg-muted p-2 rounded-md">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <LinkIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm truncate">{link}</span>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleRemoveLink(index)}
                          className="h-8 w-8 p-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {uploadProgress && files.length > 0 ? `Uploading ${files.length} file${files.length > 1 ? 's' : ''}...` : 'Saving...'}
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Changes {files.length > 0 ? `(${files.length} file${files.length > 1 ? 's' : ''} to upload)` : ''}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
