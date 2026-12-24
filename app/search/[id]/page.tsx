import { Chat } from '@/components/chat'
import { getChat } from '@/lib/actions/chat-db'
import { convertToUIMessages } from '@/lib/utils'
import { getAuthSession } from '@/lib/utils/auth'
import { notFound } from 'next/navigation'

export const maxDuration = 60

export async function generateMetadata(props: {
  params: Promise<{ id: string }>
}) {
  const { id } = await props.params
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id
  const chat = await getChat(id, userId)
  return {
    title: chat?.title.toString().slice(0, 50) || 'Search'
  }
}

export default async function SearchPage(props: {
  params: Promise<{ id: string }>
}) {
  const { id } = await props.params
  const session = await getAuthSession()
  // @ts-ignore
  const userId = session?.user?.id
  const chat = await getChat(id, userId)
  // console.log(chat, ' chat in search page')

  // @ts-ignore
  const messages = convertToUIMessages(chat?.messages || [])

  // if (!chat) {
  //   redirect('/')
  // }

  if (chat?.userId !== userId) {
    notFound()
  }

  return <Chat id={id} savedMessages={messages} threadType={chat?.type || 'general'} />
}
