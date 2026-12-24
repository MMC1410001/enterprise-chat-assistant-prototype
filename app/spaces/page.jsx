import { CreateSpaceDialog } from "@/components/create-space-dialog";
import { SpaceContextMenu } from "@/components/space-context-menu";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { getUserSpaces } from "@/lib/actions/space";
import { getAuthSession } from "@/lib/utils/auth";
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function SpacesPage() {
  const session = await getAuthSession();
  
  if (!session?.user) {
    redirect('/api/auth/signin');
  }

  const spaces = await getUserSpaces(session.user.id);

  return (
    <div className="container mx-auto py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-bold">Your Spaces</h1>
        <CreateSpaceDialog />
      </div>

      {spaces.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-semibold mb-2">No spaces yet</h2>
            <p className="text-muted-foreground">Create your first space to organize your conversations</p>
          </div>
          <CreateSpaceDialog />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {spaces.map((space) => (
            <div key={space.id} className="relative group">
              <Link href={`/spaces/${space.id}`}>
                <Card className="hover:shadow-lg transition-shadow h-full cursor-pointer">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <CardTitle>{space.name}</CardTitle>
                      {space.mode === 'PRFAQ' && (
                        <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2.5 py-0.5 rounded dark:bg-blue-900 dark:text-blue-300">
                          PRFAQ
                        </span>
                      )}
                    </div>
                    <CardDescription>
                      {space.description || "No description provided"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <MessageSquare className="h-4 w-4" />
                        <span>{space.threadCount} threads</span>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="text-xs text-muted-foreground">
                    Created {new Date(space.createdAt).toLocaleDateString()}
                  </CardFooter>
                </Card>
              </Link>
              <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                <SpaceContextMenu 
                  spaceId={space.id} 
                  spaceName={space.name}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}