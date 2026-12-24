"use client";

import { signIn } from 'next-auth/react'
import Icons from "./icons"
import { useState } from 'react';
import { useToast } from "@/lib/hooks/use-toast"
import Link from 'next/link';

const AuthForm = ({ origin = 'signUp'}) => {
    const [loading, setLoading] = useState(false)
    const {toast} = useToast(); 

    const loginWithGoogle = async () => {
        try {
            await signIn('google')
        } catch (error) {
            toast({
                title: 'Uh oh!',
                description: error.message,
                variant: 'destructive' 
            })
        } finally {
            setLoading(false)
        }
    }
  return (
    <div style={{ width: '500px' }} className='relative mx-4 rounded-md space-y-7 flex flex-col items-center justify-center gap-4 bg-zinc-800 px-4 py-6 border'>
        <Icons.Logo className="w-10 h-10 text-white" />
        <p className='text-gray-300 text-center px-5 text-lg font-bold'>{ origin == 'signUp' ? 'Welcome, by continuing you\'ll Log in to ACMEASSIST platform' : 'Welcome to ACMEASSIST'} </p>
        <button onClick={loginWithGoogle} size="sm" className="w-full flex gap-3 items-center justify-center text-md font-bold py-3 border border-gray-500 bg-gray-400/10 hover:bg-gray-500/20 transition-all duration-400 rounded-lg" >
        {loading ? null : <Icons.GoogleIcon className="w-5 h-5" />} Continue with Google
        </button>
        {/* {origin == 'signUp' ? (
            <span className='text-xs'>Already have an account? <Link className='underline' href="/sign-in">Sign in</Link></span>
        ) : (
            <span className='text-xs'>New to ACMEASSIST? <Link className='underline' href="/sign-up">Sign up</Link></span>
        )} */}
    </div>
  )
}

export default AuthForm