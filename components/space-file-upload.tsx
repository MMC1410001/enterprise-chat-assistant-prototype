'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { useToast } from '@/lib/hooks/use-toast'
import { FileText, Loader2, Plus, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'

interface SpaceFileUploadProps {
  spaceId: string
  onSuccess: () => void
  // Don't trigger a full dialog close/refresh on file upload
  preserveState?: boolean
}

export function SpaceFileUpload({ spaceId, onSuccess, preserveState = true }: SpaceFileUploadProps) {
  const [files, setFiles] = useState<File[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const fileArray = Array.from(e.target.files)
      setFiles(prev => [...prev, ...fileArray])
    }
  }

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleUpload = async () => {
    if (files.length === 0) {
      toast({
        title: 'No files selected',
        description: 'Please select at least one file to upload.',
        variant: 'destructive',
      })
      return
    }

    setIsUploading(true)
    setUploadProgress(0)

    try {
      // Create FormData
      const formData = new FormData()
      files.forEach((file, index) => {
        formData.append(`file-${index}`, file)
      })

      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval)
            return 90
          }
          return prev + 5
        })
      }, 300)

      // Upload files using the existing API
      const response = await fetch('/api/v1/space-documents', {
        method: 'POST',
        headers: {
          'X-Space-ID': spaceId,
        },
        body: formData,
      })

      clearInterval(progressInterval)
      setUploadProgress(100)

      const result = await response.json()

      if (!result.success) {
        throw new Error(result.error || 'Failed to upload files')
      }

      // Show success message
      toast({
        title: 'Files uploaded successfully',
        description: `${result.totalProcessed} file(s) processed, ${result.totalFailed || 0} failed.`,
      })

      // Clear files
      setFiles([])
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      // Call onSuccess callback if we want to refresh the parent
      if (!preserveState) {
        onSuccess()
      }
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error.message || 'An error occurred while uploading files',
        variant: 'destructive',
      })
    } finally {
      setIsUploading(false)
      setUploadProgress(0)
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="file-upload">Upload Files</Label>
        <div className="flex items-center gap-2">
          <Input
            ref={fileInputRef}
            id="file-upload"
            type="file"
            multiple
            onChange={handleFileChange}
            disabled={isUploading}
            accept=".pdf,.docx,.doc,.txt"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Files
          </Button>
        </div>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <Label>Selected Files ({files.length})</Label>
          <div className="border rounded-md divide-y">
            {files.map((file, index) => (
              <div key={index} className="flex items-center justify-between p-2">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm truncate max-w-[200px]">{file.name}</span>
                  <span className="text-xs text-muted-foreground">
                    ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0"
                  onClick={() => removeFile(index)}
                  disabled={isUploading}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {uploadProgress > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span>Uploading...</span>
            <span>{uploadProgress}%</span>
          </div>
          <Progress value={uploadProgress} className="h-2" />
        </div>
      )}

      <Button
        type="button"
        className="w-full"
        onClick={handleUpload}
        disabled={files.length === 0 || isUploading}
      >
        {isUploading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Uploading...
          </>
        ) : (
          <>
            <Upload className="mr-2 h-4 w-4" />
            Upload {files.length > 0 ? `${files.length} File${files.length !== 1 ? 's' : ''}` : 'Files'}
          </>
        )}
      </Button>
    </div>
  )
}