import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getChat } from '@/lib/actions/chat-db';
import { getAuthSession } from '@/lib/utils/auth'
import React from 'react'

export default async function SpacesRootLayout({ children }: { children: React.ReactNode }) {

    const session = await getAuthSession();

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
    } 

  return (
    <>
      { children }
    </>
  )
}