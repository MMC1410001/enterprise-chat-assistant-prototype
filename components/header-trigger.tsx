"use client"

import { LogOutIcon, Monitor, Moon, Palette, Sun } from 'lucide-react'
import { signOut } from "next-auth/react"
import { useTheme } from 'next-themes'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from './ui/dropdown-menu'

export const HeaderRightMenu = ({ trigger, session }: { trigger: React.ReactNode, session: any }) => {
    const { setTheme, theme } = useTheme()
    
    return (
      <DropdownMenu>
        <DropdownMenuTrigger className="outline-none">
          {trigger}
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>
            Hey {String(session?.user?.name)?.split(' ')[0]}
          </DropdownMenuLabel>
          
          <DropdownMenuSeparator />
          
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="space-x-4 cursor-pointer">
              <Palette className="w-4 h-4" />
              <span>Theme</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent>
                <DropdownMenuItem className='space-x-4 cursor-pointer' onClick={() => setTheme('light')}>
                  <Sun className="w-4 h-4" />
                  <span>Light</span>
                  {theme === 'light' && <span className="ml-auto">✓</span>}
                </DropdownMenuItem>
                
                <DropdownMenuItem className='space-x-4 cursor-pointer' onClick={() => setTheme('dark')}>
                  <Moon className="w-4 h-4" />
                  <span>Dark</span>
                  {theme === 'dark' && <span className="ml-auto">✓</span>}
                </DropdownMenuItem>
                
                <DropdownMenuItem className='space-x-4 cursor-pointer' onClick={() => setTheme('system')}>
                  <Monitor className="w-4 h-4" />
                  <span>System</span>
                  {theme === 'system' && <span className="ml-auto">✓</span>}
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
          
          <DropdownMenuSeparator />
          
          <DropdownMenuItem className='space-x-4 cursor-pointer' onClick={() => signOut()}>
            <LogOutIcon className="w-4 h-4" />
            <span>Logout</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }