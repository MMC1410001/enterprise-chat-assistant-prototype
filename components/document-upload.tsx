"use client";

import { uploadFile } from '@/app/actions/upload';
import { cn } from '@/lib/utils';
import { Paperclip } from 'lucide-react'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'

export default function DocumentUpload({ docInUse, setDocInUse, currentChatId, disabled }: { docInUse: boolean, setDocInUse: any, currentChatId: string, disabled?: boolean }) {

    const [files, setFiles] = useState<File[]>([])
    const [isUploading, setIsUploading] = useState<boolean>(false);
    let failedFiles: Record<string, boolean> = {}
    const [uploadError, setUploadError] = useState<string | null>(null)
    const chatId = currentChatId

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = event.target.files
        if (!selectedFiles || selectedFiles.length === 0) return

        // Convert FileList to array and limit to 4 files
        const MAX_FILES = 4
        const fileArray = Array.from(selectedFiles).slice(0, MAX_FILES)

        if (selectedFiles.length > MAX_FILES) {
            toast.warning(`Only the first ${MAX_FILES} files will be processed`)
        }

        setFiles(fileArray)

        const formData = new FormData()

        // Append all files to the form data
        fileArray.forEach((file, index) => {
          // console.log(file.name, ' file')
          if( file.type !== 'application/pdf' && file.type !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ) {
            setUploadError('Only PDF and DOCX files are allowed')

            failedFiles[file.name] = true
          } else {
            if(file.size > 10 * 1024 * 1024) {
              setUploadError('File size exceeds 10MB limit')
              failedFiles[file.name] = true;
              toast.error('File size exceeds 10MB limit')
            } else {
              formData.append('file', file)
            }
          }
        })

        setIsUploading(true)
        setUploadError(null)

        // Show loading toast
        const loadingToast = toast.loading(
            `Uploading ${fileArray.length} file${fileArray.length > 1 ? 's' : ''}...`
        )

        try {
            const response = await fetch("/api/v1/embed", {
                method: "POST",
                body: formData,
                headers: {
                    "X-Chat-ID": chatId,
                },
            });

            if (!response.ok) {
                throw new Error(`Failed to upload files: ${response.statusText}`);
            }

            let result = await response.json();

            if (!result.success) {
                throw new Error('File upload failed')
            }

            // Dismiss loading toast and show success toast
            toast.dismiss(loadingToast)

            // Show summary of results
            if (result.totalFailed > 0) {
                toast.warning(`Uploaded ${result.totalProcessed} file${result.totalProcessed !== 1 ? 's' : ''}, ${result.totalFailed} failed`)
            } else {
                toast.success(`Successfully uploaded ${result.totalProcessed} file${result.totalProcessed !== 1 ? 's' : ''}`)
            }

            // If at least one file was processed successfully, enable document usage
            if (result.totalProcessed > 0) {
                setDocInUse(true)
            }
        } catch (error: any) {
            console.error('Error uploading files:', error)

            // Dismiss loading toast and show error toast
            toast.dismiss(loadingToast)
            toast.error(error.message || 'Error uploading files')

            setUploadError(error.message)
            setDocInUse(false)
        } finally {
            setIsUploading(false)

            // Clear the file input
            const fileInput = document.getElementById('file') as HTMLInputElement
            if (fileInput) {
                fileInput.value = ''
            }
            if (Object.keys(failedFiles).length === fileArray.length) {
                toast.error('All files failed to upload');
                return
            } else if (Object.keys(failedFiles).length > 0) {
              let failedFilesNames = Object.keys(failedFiles).join(', ')
              toast.warning(`${failedFilesNames} failed to upload`);
            }
        }
    }
  return (
    <div 
      className={cn('flex justify-center items-center gap-2 border rounded-full p-2 relative group',
        docInUse ? 'bg-accent-blue border-accent-blue-border text-accent-blue-foreground' : 'bg-transparent border-zinc-300 dark:border-zinc-600',
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none')}
    >
      {disabled && (
        <div className="absolute opacity-0 group-hover:opacity-100 pointer-events-none bottom-full left-1/2 -translate-x-1/2 mb-2 p-2 bg-background border text-foreground text-sm rounded-lg shadow-lg whitespace-nowrap z-50 transition-opacity duration-200 ease-in-out">
          {/* You are not the owner of this thread. You can only view. */}
        </div>
      )}
      {!disabled && (
        <label htmlFor="file" className="cursor-pointer">
          <Paperclip className={cn("size-5", isUploading && "animate-pulse")} />
          <input
            type="file"
            accept=".pdf,.docx"
            id="file"
            name="document"
            hidden
            multiple
            onChange={handleFileChange}
            disabled={isUploading}
          />
        </label>
      )}
      {disabled && (
        <Paperclip className="size-5" />
      )}
    </div>
  )
}