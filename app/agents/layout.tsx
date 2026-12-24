import { getAuthSession } from '@/lib/utils/auth';
import { redirect } from 'next/navigation';
import React from 'react';

async function AgentsLayout({ children }: { children: React.ReactNode }) {
    const session = await getAuthSession();
    if (!session?.user) {
        redirect('/sign-in')
    }
  return (
    <div className='w-full h-full'>
        {children}
    </div>
  )
}

export default AgentsLayout