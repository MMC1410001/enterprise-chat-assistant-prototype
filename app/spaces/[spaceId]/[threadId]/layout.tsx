import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getChat } from '@/lib/actions/chat-db';
import { getAuthSession } from '@/lib/utils/auth'
import React from 'react'

async function ThreadLayout({ children, params }: { children: React.ReactNode, params: any }) {

    const { threadId,spaceId } = await params;
    const session = await getAuthSession();

    const thread = await getChat(threadId, session?.user?.id)

    if (!session) {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <Card className="w-[450px]">
            <CardHeader>
              <CardTitle>Sign in required</CardTitle>
              <CardDescription>Please sign in to view this thread.</CardDescription>
            </CardHeader>
          </Card>
        </div>
      );
    } else if (!thread) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <Card className="w-[450px]">
                  <CardHeader>
                    <CardTitle>Thread not found</CardTitle>
                    <CardDescription>The thread you are looking for does not exist or you do not have access to it.</CardDescription>
                  </CardHeader>
                </Card>
            </div>
        );
    }

  return (
    <>
      { children }
    </>
  )
}

export default ThreadLayout