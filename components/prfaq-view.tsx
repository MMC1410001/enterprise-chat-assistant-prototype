'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Link as LinkIcon, Paperclip } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './ui/button'

interface PRFAQData {
  problemStatement: string
  solution: string
  links?: string[]
  fileNames?: string[]
}

interface PRFAQViewProps {
  data: PRFAQData
  threadId: string
}

export function PRFAQView({ data, threadId }: PRFAQViewProps) {
  const [files, setFiles] = useState<{ name: string; url?: string }[]>([])
  
  // Format links to be more user-friendly
  const formatLinks = (links: string[] = []) => {
    return links.filter(link => link.trim() !== '').map(link => {
      try {
        const url = new URL(link)
        return {
          display: url.hostname + url.pathname.substring(0, 15) + (url.pathname.length > 15 ? '...' : ''),
          url: link
        }
      } catch (e) {
        return {
          display: link.substring(0, 30) + (link.length > 30 ? '...' : ''),
          url: link.startsWith('http') ? link : `https://${link}`
        }
      }
    })
  }
  
  // Load file metadata from Supabase if available
  useEffect(() => {
    const fetchDocuments = async () => {
      if (data.fileNames && data.fileNames.length > 0) {
        try {
          // Fetch documents from Supabase space_documents table
          const response = await fetch(`/api/v1/space-documents?spaceId=${threadId.split('/')[0]}`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          });
          
          if (response.ok) {
            const result = await response.json();
            if (result.documents && result.documents.length > 0) {
              // Map the documents to the expected format
              setFiles(result.documents.map((doc: any) => ({
                name: doc.filename,
                // In a real implementation, you might have a URL to download the file
                // url: doc.downloadUrl
              })));
            } else {
              // Fallback to just using the file names
              setFiles(data.fileNames.map(name => ({ name })));
            }
          } else {
            // Fallback to just using the file names
            setFiles(data.fileNames.map(name => ({ name })));
          }
        } catch (error) {
          console.error('Error fetching documents:', error);
          // Fallback to just using the file names
          setFiles(data.fileNames.map(name => ({ name })));
        }
      }
    };
    
    fetchDocuments();
  }, [data.fileNames, threadId])
  
  const formattedLinks = formatLinks(data.links)
  
  return (
    <div className="space-y-6 max-w-4xl mx-auto py-8">
      <Card>
        <CardHeader>
          <CardTitle>Problem Statement</CardTitle>
          <CardDescription>The problem this PRFAQ addresses</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="whitespace-pre-wrap">{data.problemStatement}</div>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Solution</CardTitle>
          <CardDescription>The proposed solution</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="whitespace-pre-wrap">{data.solution}</div>
        </CardContent>
      </Card>
      
      {files.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Paperclip className="h-5 w-5" />
              Attachments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {files.map((file, index) => (
                <div key={index} className="flex items-center justify-between bg-muted p-3 rounded-md">
                  <div className="flex items-center gap-2">
                    <Paperclip className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{file.name}</span>
                  </div>
                  {file.url && (
                    <Button variant="ghost" size="sm" asChild>
                      <a href={file.url} target="_blank" rel="noopener noreferrer">
                        View
                      </a>
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {formattedLinks.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5" />
              Links
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {formattedLinks.map((link, index) => (
                <div key={index} className="flex items-center justify-between bg-muted p-3 rounded-md">
                  <div className="flex items-center gap-2">
                    <LinkIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{link.display}</span>
                  </div>
                  <Button variant="ghost" size="sm" asChild>
                    <a href={link.url} target="_blank" rel="noopener noreferrer">
                      Visit
                    </a>
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}