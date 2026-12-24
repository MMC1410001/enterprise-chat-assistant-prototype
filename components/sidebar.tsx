import { getAuthSession } from '@/lib/utils/auth'
import HistoryContainer from './history-container'

export async function Sidebar() {
  const session = await getAuthSession() // TBD: Coming null, handled in the sever action of getChats
  // @ts-ignore
  const userId = session?.user?.id || 'anonymousSidebar'
  const isSignin = userId === 'anonymousSidebar';

  return <HistoryContainer location="sidebar" session={session as any} isSignin={isSignin}/>
}
