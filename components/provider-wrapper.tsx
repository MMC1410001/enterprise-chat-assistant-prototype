"use client";

import { SessionProvider } from "next-auth/react";
import { SidebarProvider } from "./ui/sidebar";
import { ThemeProvider } from "./theme-provider";
import { usePathname } from 'next/navigation'
import { useIsMobile } from "@/lib/hooks/use-mobile"
import { use } from "react";
export function ProviderWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (useIsMobile()) {
    return (
      <div className="flex flex-col justify-center items-center h-screen">
        <h1>Can only be access via Desktop</h1>
      </div>
    );
  }
  return <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            <SidebarProvider
              defaultOpen={
                pathname === '/search' || pathname.startsWith('/search/')
              }
              className="w-full"
            >
            <SessionProvider>{children}</SessionProvider>
            </SidebarProvider>
            </ThemeProvider>;
}