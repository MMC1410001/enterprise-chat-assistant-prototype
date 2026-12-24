import { Chat } from '@/components/chat'
import { generateId } from 'ai'
import { redirect } from 'next/navigation'

export default function Page() {
  // const id = generateId()
  // return <Chat id={id} />
  redirect('/search');
}
