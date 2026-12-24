"use client";

import { AddMemberDialog } from "@/components/add-member-dialog";
import { SpaceContextMenu } from "@/components/space-context-menu";
import { SpaceDetailsView } from "@/components/space-details-view";
import { ThreadContextMenu } from "@/components/thread-context-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createThread, getSpaceAllData } from "@/lib/actions/space";
import { ArrowLeft, Clock, MessageSquare, Plus, UserPlus } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

export function SpaceView({
  space,
  threads,
  members,
  spaceId,
}: {
  space: any;
  threads: any[];
  members: any[];
  spaceId: string;
}) {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [isLoading, setIsLoading] = useState(false);
  const [isCreatingThread, setIsCreatingThread] = useState(false);

  const handleNewGenericThreadClick = async () => {
    if (isCreatingThread) return;
    setIsCreatingThread(true);

    try {
      const defaultTitle = `New Thread ${new Date().toLocaleTimeString()}`;
      const thread = await createThread({
        title: defaultTitle,
        spaceId
      });
      router.push(`/spaces/${spaceId}/${thread.id}`);
    } catch (error) {
      console.error("Failed to create generic thread:", error);
      setIsCreatingThread(false);
    }
  };

  return (
    <div className="container mx-auto py-6">
      {/* Space Header */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4 min-w-0"> 
          <ArrowLeft className="cursor-pointer" onClick={() => router.back()} />
          <div className="capitalize bg-gradient-to-br from-blue-500 to-purple-600 h-12 w-12 rounded-xl flex items-center justify-center text-white text-xl font-bold shrink-0">
            {space.name.slice(0, 1) || "S"}
          </div>
          <div className="min-w-0"> {/* Added min-w-0 */}
            <h1 className="text-2xl font-bold truncate" title={space.name}>{space.name}</h1>
            <p className="text-muted-foreground text-sm mt-1 truncate">{space.description || "No description provided"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-4">
          {threads.length > 0 && (
            <Button onClick={handleNewGenericThreadClick} disabled={isCreatingThread} size="sm"> 
              <Plus className="mr-2 h-4 w-4" />
              New Thread
            </Button>
          )}
          <SpaceContextMenu 
            spaceId={spaceId} 
            spaceName={space.name}
          />
        </div>
      </div>

      {/* Main Content and Sidebar Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Area */}
        <div className="lg:col-span-2">
          {threads.length === 0 ? (
            <div className="flex items-center justify-center h-[calc(100vh-200px)]">
              <Button 
                onClick={handleNewGenericThreadClick} 
                disabled={isCreatingThread} 
                size="lg" 
                className="shadow-lg hover:shadow-xl transition-all gap-2 rounded-full px-8 py-6"
              >
                <Plus className="h-6 w-6" />
                Start a New Thread
              </Button>
            </div>
          ) : (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-lg">Recent Threads</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {threads.map((thread) => (
                    <div key={thread.id}>
                      <Link href={`/spaces/${spaceId}/${thread.id}`} className="block group">
                        <Card className="hover:shadow-md transition-shadow cursor-pointer border-l-4 border-l-transparent group-hover:border-l-primary border bg-muted-foreground/10">
                          <CardHeader className="py-3 px-4">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 overflow-hidden">
                                <MessageSquare className="h-4 w-4 text-muted-foreground shrink-0" />
                                <CardTitle className="text-base font-medium truncate" 
                                title={thread.title}>{thread.title}</CardTitle>
                              </div>
                              <div className="flex items-center gap-2">
                                <CardDescription className="flex items-center gap-1 text-xs whitespace-nowrap shrink-0">
                                  <Clock className="h-3 w-3" />
                                  {new Date(thread.updatedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                                </CardDescription>
                                {/* Only show delete option if user is thread creator */}
                                {thread.userId === session?.user?.id && (
                                  <ThreadContextMenu 
                                    threadId={thread.id} 
                                    threadTitle={thread.title}
                                    spaceId={spaceId}
                                  />
                                )}
                              </div>
                            </div>
                          </CardHeader>
                          {/* Display last message info if available */}
                          {thread.lastMessage ? (
                            <CardContent className="py-2 px-4 border-t">
                              <div className="flex items-start gap-2">
                                <Avatar className="h-6 w-6 mt-0.5 shrink-0">
                                  <AvatarImage src={thread.lastMessage.user?.image || ""} />
                                  <AvatarFallback>
                                    {thread.lastMessage.user?.name?.[0]?.toUpperCase() || "U"}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="text-sm text-muted-foreground line-clamp-2">
                                  {thread.lastMessage.content}
                                </div>
                              </div>
                            </CardContent>
                          ) : (
                            <CardContent className="py-2 px-4 border-t">
                              <div className="text-sm text-muted-foreground italic h-[36px] flex items-center">
                                No messages yet
                              </div>
                            </CardContent>
                          )}
                        </Card>
                      </Link>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="lg:col-span-1">
          <div className="space-y-6 sticky top-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Space Details</CardTitle>
              </CardHeader>
              <CardContent>
                {spaceId ? (
                  <SpaceDetailsView 
                    spaceId={spaceId} 
                    compact={true} 
                    key={`space-details-${spaceId}`} // Add key to ensure proper re-rendering
                  />
                ) : (
                  <div className="text-center py-4 text-muted-foreground">
                    No space ID provided
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-lg">Members ({members?.length || 0})</CardTitle>
                  {space && (
                    <AddMemberDialog
                      spaceId={spaceId}
                      spaceName={space.name}
                      trigger={
                        <Button variant="outline" size="sm">
                          <UserPlus className="mr-2 h-4 w-4" />
                          Manage
                        </Button>
                      }
                      onSuccess={() => {
                        const refreshData = async () => {
                          try {
                            const { members: membersData } = await getSpaceAllData(spaceId);
                            console.log("Members reloaded:", membersData);
                            // setMembers(membersData);
                          } catch (error) {
                            console.error("Failed to reload members:", error);
                          }
                        };
                        refreshData();
                      }}
                    />
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                   {/* Add safety check for members array */}
                  {members && members.length > 0 ? (
                    <>
                      {members.slice(0, 5).map((member) => (
                        // Ensure member structure is correct (e.g., member.user.image)
                        <div key={member.id} className="flex items-center gap-3"> 
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={member.image || ""} />
                            <AvatarFallback>{member.name?.[0]?.toUpperCase() || "U"}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium text-sm">{member.name  || "Unknown User"}</div>
                            <div className="text-xs text-muted-foreground capitalize">{member.role?.toLowerCase() || 'member'}</div>
                          </div>
                        </div>
                      ))}
                      {members.length > 5 && (
                        <Button variant="link" size="sm" className="p-0 h-auto text-sm">
                          {/* TODO: Implement view all members */}
                          + {members.length - 5} more members
                        </Button>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No members found in this space.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}