'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BookOpen, Clock, Edit, ExternalLink, FileText, Lightbulb, Link as LinkIcon, Paperclip, Search, UserPlus, Users } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AddMemberDialog } from './add-member-dialog'
import { SpaceEditDialog } from './space-edit-dialog'
import { SpaceMembersList } from './space-members-list'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Skeleton } from './ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { th } from 'zod/v4/locales'

interface SpaceDetailsData {
  id: string
  title: string
  description?: string
  mode: string
  details?: {
    prfaqTopic: string
    problemStatement: string
    solution: string
    thoughts: string
  }
  links?: string[]
  createdAt?: string
}

interface SpaceDetailsViewProps {
  spaceId: string;
  compact?: boolean;
}

export function SpaceDetailsView({ spaceId, compact = false }: SpaceDetailsViewProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [spaceData, setSpaceData] = useState<SpaceDetailsData | null>(null)
  const [files, setFiles] = useState<{ name: string; url?: string }[]>([])
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const { data: session } = useSession()
  
  // Use refs to prevent unnecessary re-fetches
  const fetchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lastFetchedRef = useRef<string | null>(null)
  const isMountedRef = useRef(true)
  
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
  
  // Debounced function to fetch space details with memoization
  const fetchSpaceDetails = useCallback(async () => {
    // Skip if no spaceId or if we've already fetched this spaceId and have data
    if (!spaceId || (lastFetchedRef.current === spaceId && spaceData !== null)) {
      // If we already have data for this spaceId, just exit early
      if (isLoading) setIsLoading(false);
      return;
    }
    
    // Clear any existing timeout
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }
    
    // Set a timeout to prevent rapid consecutive calls
    fetchTimeoutRef.current = setTimeout(async () => {
      if (!isMountedRef.current) return;
      
      // Only show loading state if we don't have data yet
      if (!spaceData) {
        setIsLoading(true);
      }
      setError(null);
      
      try {
        // Update the last fetched spaceId to prevent duplicate fetches
        lastFetchedRef.current = spaceId;
        
        console.log(`Fetching space details for ${spaceId}`);
        
        // Fetch space details from our new API endpoint
        const response = await fetch(`/api/v1/space-details?spaceId=${spaceId}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache, no-store, must-revalidate'
          }
        });
        
        if (!isMountedRef.current) return;
        
        if (!response.ok) {
          throw new Error(`Failed to fetch space details: ${response.statusText}`);
        }
        
        const result = await response.json();
        console.log(result, ' result in space details view');
        
        if (!isMountedRef.current) return;
        
        if (!result.success) {
          throw new Error(result.error || 'Failed to fetch space details');
        }
        
        setSpaceData(result.space);
        
        // Set files from the documents
        if (result.documents && result.documents.length > 0) {
          setFiles(result.documents.map((doc: any) => ({
            name: doc.filename,
            // In a real implementation, you might have a URL to download the file
            // url: doc.downloadUrl
          })));
        } else {
          setFiles([]);
        }
      } catch (error: any) {
        if (!isMountedRef.current) return;
        console.error('Error fetching space details:', error);
        setError(error.message || 'Failed to load space details');
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    }, 500); // Increased to 500ms debounce for better performance
  }, [spaceId])
  
  // Load space details and documents only once on mount or when spaceId changes
  useEffect(() => {
    // Set mounted flag
    isMountedRef.current = true;
    
    // Only fetch if spaceId exists and is not empty
    if (spaceId) {
      // If the spaceId has changed, clear the lastFetchedRef to force a new fetch
      if (lastFetchedRef.current !== spaceId) {
        lastFetchedRef.current = null;
        // Fetch the space details
        fetchSpaceDetails();
      }
    }
    
    // Cleanup function to prevent state updates after unmount
    return () => {
      isMountedRef.current = false;
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, [spaceId]); // Only re-fetch when spaceId changes
  
  if (isLoading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto py-8">
        <Skeleton className="h-48 w-96" />
      </div>
    )
  }
  
  if (error) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto py-8">
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-700">Error</CardTitle>
            <CardDescription className="text-red-600">Failed to load space details</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-red-500">{error}</p>
          </CardContent>
        </Card>
      </div>
    )
  }
  
  if (!spaceData) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>Space not found</CardTitle>
            <CardDescription>The space you're looking for doesn't exist or you don't have access to it.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }
  
  const formattedLinks = formatLinks(spaceData.links)
  const isPRFAQ = spaceData.mode === 'PRFAQ'
  
  // If compact mode is enabled, render a simplified version for the sidebar (Perplexity-like)
  if (compact) {
    return (
      <div>
        {/* Edit Button */}
        <div className="">
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-8 w-8 p-0" 
            onClick={() => setIsEditDialogOpen(true)}
            title="Edit Space Details"
          >
            <Edit className="h-4 w-4" />
          </Button>
          
          {/* Edit Dialog */}
          {isEditDialogOpen && (
            <SpaceEditDialog
              isOpen={isEditDialogOpen}
              onClose={() => setIsEditDialogOpen(false)}
              spaceId={spaceId}
              initialData={{
                problemStatement: spaceData?.details?.problemStatement,
                solution: spaceData?.details?.solution,
                links: spaceData?.links,
                prfaqTopic :spaceData?.details?.prfaqTopic,
                thoughts: spaceData?.details?.thoughts
                
              }}
              onSuccess={() => {
                // Force a refresh by clearing the lastFetchedRef
                lastFetchedRef.current = null;
                // Use a timeout to prevent potential state update loops
                setTimeout(() => {
                  if (isMountedRef.current) {
                    // Reload space data after successful edit
                    fetchSpaceDetails();
                  }
                }, 0);
              }}
            />
          )}
        </div>
        
        {/* Problem Statement Section */}
        {isPRFAQ && spaceData.details?.problemStatement && (
          <div className="p-4 border-b border-border">
            <div className="flex items-start gap-3 mb-2">
              <div className="bg-blue-100 p-1.5 rounded-lg mt-0.5">
                <Search className="h-4 w-4 text-blue-700" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm mb-1.5">Problem Statement</h3>
                <div className="text-sm text-muted-foreground line-clamp-3 mb-1" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere', hyphens: 'auto' }}>
                  {spaceData.details.problemStatement}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Solution Section */}
        {isPRFAQ && spaceData.details?.solution && (
          <div className="p-4 border-b border-border">
            <div className="flex items-start gap-3 mb-2">
              <div className="bg-yellow-100 p-1.5 rounded-lg mt-0.5">
                <Lightbulb className="h-4 w-4 text-yellow-700" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-sm mb-1.5">Solution</h3>
                <div className="text-sm text-muted-foreground line-clamp-3 mb-1" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere', hyphens: 'auto' }}>
                  {spaceData.details.solution}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Files Section */}
        {files.length > 0 && (
          <div className="p-4 border-b border-border">
            <div className="flex items-start gap-3 mb-2">
              <div className="bg-orange-100 p-1.5 rounded-lg mt-0.5">
                <FileText className="h-4 w-4 text-orange-700" />
              </div>
              <div className="flex-1">
                <h3 className="font-medium text-sm mb-1.5">Files</h3>
                <div className="space-y-2">
                  {files.slice(0, 3).map((file, index) => (
                    <div key={index} className="flex items-center justify-between text-sm py-1">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <Paperclip className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        <span className="truncate text-wrap">{file.name}</span>
                      </div>
                      {file.url && (
                        <Button variant="ghost" size="sm" className="h-6 px-2 ml-2 flex-shrink-0">
                          View
                        </Button>
                      )}
                    </div>
                  ))}
                  {files.length > 3 && (
                    <Button variant="link" size="sm" className="p-0 h-auto mt-1">
                      View all {files.length} files
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Links Section */}
        {formattedLinks.length > 0 && (
          <div className="p-4 border-b border-border">
            <div className="flex items-start gap-3 mb-2">
              <div className="bg-purple-100 p-1.5 rounded-lg mt-0.5">
                <LinkIcon className="h-4 w-4 text-purple-700" />
              </div>
              <div className="flex-1">
                <h3 className="font-medium text-sm mb-1.5">Links</h3>
                <div className="space-y-2">
                  {formattedLinks.slice(0, 3).map((link, index) => (
                    <div key={index} className="flex items-center justify-between text-sm py-1">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        <span className="truncate">{link.display}</span>
                      </div>
                      <Button variant="ghost" size="sm" className="h-6 px-2 ml-2 flex-shrink-0" asChild>
                        <a href={link.url} target="_blank" rel="noopener noreferrer">
                          Visit
                        </a>
                      </Button>
                    </div>
                  ))}
                  {formattedLinks.length > 3 && (
                    <Button variant="link" size="sm" className="p-0 h-auto mt-1">
                      View all {formattedLinks.length} links
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        
        <div className="p-4 text-xs text-muted-foreground flex items-center justify-between gap-1.5 border-t border-border">
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5" />
            <span>Created {new Date(spaceData.createdAt || Date.now()).toLocaleDateString("en-In", { day: "2-digit", month: 'short', year: '2-digit'})}</span>
          </div>
          <div className="bg-primary/10 p-1 rounded-full">
            <span className="text-[10px] px-3 font-medium text-primary">{spaceData.mode || 'PRIVATE'}</span>
          </div>
        </div>
      
      </div>
    );
  }

  // Full view for the main content area
  return (
    <div className="max-w-5xl mx-auto">
      {/* Header with space info */}
      <div className="flex items-start justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="bg-gradient-to-br from-blue-500 to-purple-600 h-16 w-16 rounded-xl flex items-center justify-center text-white text-2xl font-bold">
            {spaceData.title.charAt(0)}
          </div>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              {spaceData.title}
              {isPRFAQ && (
                <Badge variant="outline" className="ml-2 bg-blue-50 text-blue-700 border-blue-200">
                  PRFAQ
                </Badge>
              )}
            </h1>
            <p className="text-muted-foreground mt-1">{spaceData.description}</p>
            <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>Created {new Date(spaceData.createdAt || Date.now()).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setIsEditDialogOpen(true)}
            className="flex items-center gap-2"
          >
            <Edit className="h-4 w-4" />
            Edit Space
          </Button>
          
          <AddMemberDialog
            spaceId={spaceId}
            spaceName={spaceData.title}
            trigger={
              <Button 
                variant="default" 
                size="sm" 
                className="flex items-center gap-2"
              >
                <UserPlus className="h-4 w-4" />
                Add Member
              </Button>
            }
          />
        </div>
        
        {/* Edit Dialog */}
        {isEditDialogOpen && (
          <SpaceEditDialog
            isOpen={isEditDialogOpen}
            onClose={() => setIsEditDialogOpen(false)}
            spaceId={spaceId}
            initialData={{
              prfaqTopic: spaceData?.details?.prfaqTopic,
              problemStatement: spaceData?.details?.problemStatement,
              solution: spaceData?.details?.solution,
              thoughts: spaceData?.details?.thoughts,
              links: spaceData?.links
            }}
            onSuccess={() => {
              // Force a refresh by clearing the lastFetchedRef
              lastFetchedRef.current = null;
              // Reload space data after successful edit
              fetchSpaceDetails();
            }}
          />
        )}
      </div>
      
      {/* Perplexity-like tabs */}
      <Tabs defaultValue="overview" className="w-full mb-6" onValueChange={(value) => {
        // Only update if the value has actually changed to prevent unnecessary re-renders
        if (value !== activeTab) {
          setActiveTab(value);
        }
      }}>
        <TabsList className="w-full justify-start border-b rounded-none bg-transparent h-auto p-0">
          <TabsTrigger 
            value="overview" 
            className={`rounded-none border-b-2 ${activeTab === 'overview' ? 'border-primary' : 'border-transparent'} px-4 py-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none`}
          >
            <BookOpen className="h-4 w-4 mr-2" />
            Overview
          </TabsTrigger>
          {isPRFAQ && (
            <TabsTrigger 
              value="problem" 
              className={`rounded-none border-b-2 ${activeTab === 'problem' ? 'border-primary' : 'border-transparent'} px-4 py-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none`}
            >
              <Search className="h-4 w-4 mr-2" />
              Problem
            </TabsTrigger>
          )}
          {isPRFAQ && (
            <TabsTrigger 
              value="solution" 
              className={`rounded-none border-b-2 ${activeTab === 'solution' ? 'border-primary' : 'border-transparent'} px-4 py-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none`}
            >
              Solution
            </TabsTrigger>
          )}
          <TabsTrigger 
            value="collaborators" 
            className={`rounded-none border-b-2 ${activeTab === 'collaborators' ? 'border-primary' : 'border-transparent'} px-4 py-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none`}
          >
            <Users className="h-4 w-4 mr-2" />
            Collaborators
          </TabsTrigger>
          {files.length > 0 && (
            <TabsTrigger 
              value="documents" 
              className={`rounded-none border-b-2 ${activeTab === 'documents' ? 'border-primary' : 'border-transparent'} px-4 py-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none`}
            >
              <FileText className="h-4 w-4 mr-2" />
              Documents
            </TabsTrigger>
          )}
          {formattedLinks.length > 0 && (
            <TabsTrigger 
              value="links" 
              className={`rounded-none border-b-2 ${activeTab === 'links' ? 'border-primary' : 'border-transparent'} px-4 py-2 data-[state=active]:bg-transparent data-[state=active]:shadow-none`}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Links
            </TabsTrigger>
          )}
        </TabsList>
        
        <TabsContent value="overview" className="mt-6 space-y-6">
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-blue-500" />
                Space Overview
              </CardTitle>
              <CardDescription>Key information about this space</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-sm text-muted-foreground mb-1">Space Type</h3>
                  <p>{spaceData.mode === 'PRFAQ' ? 'Problem-Solution (PRFAQ)' : 'Standard Space'}</p>
                </div>
                
                {spaceData.description && (
                  <div>
                    <h3 className="font-medium text-sm text-muted-foreground mb-1">Description</h3>
                    <p>{spaceData.description}</p>
                  </div>
                )}

                {spaceData.mode === 'PRFAQ' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-sm text-muted-foreground mb-1">PRFAQ Topic</h3>
                      <p>{spaceData.details?.prfaqTopic || 'No topic provided'}</p>
                    </div>
                    <div>
                      <h3 className="font-medium text-sm text-muted-foreground mb-1">Thoughts</h3>
                      <p className="whitespace-pre-wrap">{spaceData.details?.thoughts || 'No thoughts provided'}</p>
                    </div>
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  {isPRFAQ && spaceData.details?.problemStatement && (
                    <Card className="bg-blue-50 border-blue-200">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2 text-blue-700">
                          <Search className="h-4 w-4" />
                          Problem Statement
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm line-clamp-3">{spaceData.details.problemStatement}</p>
                        <Button variant="link" size="sm" className="p-0 h-auto mt-2 text-blue-600" onClick={() => setActiveTab('problem')}>
                          View full problem
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                  
                  {isPRFAQ && spaceData.details?.solution && (
                    <Card className="bg-green-50 border-green-200">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center gap-2 text-green-700">

                          Solution
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-sm line-clamp-3">{spaceData.details.solution}</p>
                        <Button variant="link" size="sm" className="p-0 h-auto mt-2 text-green-600" onClick={() => setActiveTab('solution')}>
                          View full solution
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </div>
                
                <div className="flex flex-wrap gap-4 mt-4">
                  {files.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Paperclip className="h-4 w-4 text-muted-foreground" />
                      <span>{files.length} document{files.length !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                  
                  {formattedLinks.length > 0 && (
                    <div className="flex items-center gap-2">
                      <LinkIcon className="h-4 w-4 text-muted-foreground" />
                      <span>{formattedLinks.length} link{formattedLinks.length !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {isPRFAQ && (
          <TabsContent value="problem" className="mt-6">
            <Card className="border-l-4 border-l-blue-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Search className="h-5 w-5 text-blue-500" />
                  Problem Statement
                </CardTitle>
                <CardDescription>The problem this space addresses</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="prose max-w-none">
                  <div className="whitespace-pre-wrap" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere', hyphens: 'auto' }}>{spaceData.details?.problemStatement}</div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
        
        {isPRFAQ && (
          <TabsContent value="solution" className="mt-6">
            <Card className="border-l-4 border-l-green-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">

                  Solution
                </CardTitle>
                <CardDescription>The proposed solution</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="prose max-w-none">
                  <div className="whitespace-pre-wrap" style={{ wordBreak: 'break-word', overflowWrap: 'anywhere', hyphens: 'auto' }}>{spaceData.details?.solution}</div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
        
        {files.length > 0 && (
          <TabsContent value="documents" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Documents
                </CardTitle>
                <CardDescription>Files attached to this space</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3">
                  {files.map((file, index) => (
                    <div key={index} className="flex items-center justify-between bg-muted p-3 rounded-md hover:bg-muted/80 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded">
                          <Paperclip className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{file.name}</p>
                          <p className="text-xs text-muted-foreground">Added to space</p>
                        </div>
                      </div>
                      {file.url && (
                        <Button variant="outline" size="sm" asChild>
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
          </TabsContent>
        )}
        
        <TabsContent value="collaborators" className="mt-6 space-y-6">
          <Card className="border-l-4 border-l-indigo-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-500" />
                Collaborators
              </CardTitle>
              <CardDescription>Manage people who have access to this space</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-medium">Add people to this space</h3>
                  <AddMemberDialog
                    spaceId={spaceId}
                    spaceName={spaceData.title}
                    onSuccess={() => {
                      // Force a refresh of the members list
                      setActiveTab('collaborators')
                    }}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  Members can view and contribute to this space. You can add people by email if they already have an account.
                </p>
              </div>
            </CardContent>
          </Card>
          
          <SpaceMembersList spaceId={spaceId} />
        </TabsContent>
        
        {formattedLinks.length > 0 && (
          <TabsContent value="links" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LinkIcon className="h-5 w-5" />
                  External Links
                </CardTitle>
                <CardDescription>Resources related to this space</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3">
                  {formattedLinks.map((link, index) => (
                    <div key={index} className="flex items-center justify-between bg-muted p-3 rounded-md hover:bg-muted/80 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded">
                          <ExternalLink className="h-5 w-5 text-primary" />
                        </div>
                        <span>{link.display}</span>
                      </div>
                      <Button variant="outline" size="sm" asChild>
                        <a href={link.url} target="_blank" rel="noopener noreferrer">
                          Visit
                        </a>
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}