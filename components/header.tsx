import { getAuthSession } from '@/lib/utils/auth'
import React from 'react'
import { HeaderRightMenu } from './header-trigger'

export const Header: React.FC = async () => {
  const session = await getAuthSession();
  
  return (
    <header className="fixed w-full p-2 flex justify-between items-center z-10 backdrop-blur md:backdrop-blur-none bg-background/80 md:bg-transparent">
      <div>
        {/* <a href="/">
          <IconLogo className={cn('w-5 h-5')} />
          <span className="sr-only">ACMEASSIST</span>
        </a> */}
      </div>
      <div className="flex items-center gap-0.5">
        {session?.user && 
          <div className="cursor-pointer">
            <HeaderRightMenu
              trigger={
                <img
                  className="border-2 border-gray-300 rounded-full cursor-pointer"
                  src={session?.user?.image || ''}
                  alt="user image"
                  width={32}
                  height={32}
                />
              }
              session={session} 
            />
          </div>
        }
      </div>
    </header>
  )
}

export default Header
