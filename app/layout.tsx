import Footer from '@/components/footer'
import { ProviderWrapper } from '@/components/provider-wrapper'
import { Sidebar } from '@/components/sidebar'
import { ThemeProvider } from '@/components/theme-provider'
import { SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { cn } from '@/lib/utils'
import '@/styles/globals.css'
import type { Metadata, Viewport } from 'next'
import { Inter as FontSans } from 'next/font/google'

const fontSans = FontSans({
  subsets: ['latin'],
  variable: '--font-sans'
})

const title = 'ACMEASSIST'
const description = 'The Super App for acmefinance'

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title,
    description
  },
  icons: {
    icon: '/favicon.svg'
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1
}

interface CustomHtmlAttributes extends React.HTMLAttributes<HTMLHtmlElement> {
  suppressWarning?: boolean
  builtWith?: string
  stealthMode?: boolean
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  const enableSaveChatHistory =
    process.env.NEXT_PUBLIC_ENABLE_SAVE_CHAT_HISTORY === 'true'
  return (
    <html
      lang="en"
      built-with="ocode"
      suppress-warning="false"
      stealth-mode="false"
      suppressHydrationWarning
      {...({} as CustomHtmlAttributes)}
    >
      <body className={cn('font-sans antialiased', fontSans.variable)}>
        <ProviderWrapper>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
            <SidebarProvider defaultOpen={true}>
              <div className="flex min-h-screen w-full">
                {enableSaveChatHistory && <Sidebar />}
                <main className="main_content flex-1 transition-[margin] duration-200 ease-in-out peer-data-[state=expanded]:md:ml-[16rem] peer-data-[state=collapsed]:md:ml-[3rem] relative">
                  {children}
                  <Footer />
                </main>
              </div>
              <Toaster />
            </SidebarProvider>
          </ThemeProvider>
        </ProviderWrapper>
      </body>
    </html>
  )
}
