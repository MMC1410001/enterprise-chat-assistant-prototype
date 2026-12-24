import { getAuthSession } from '@/lib/utils/auth';
import { redirect } from 'next/navigation';
import React from 'react'

async function AuthLayout({ children } : { children: React.ReactNode }) {
    const session = await getAuthSession();
    if (session?.user) {
        redirect('/search')
    }
  return (
    <div className='mx-auto w-full'>
        { children }
    </div>
  )
}

export default AuthLayout