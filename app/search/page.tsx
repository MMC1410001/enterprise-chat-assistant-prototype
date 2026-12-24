import { Chat } from '@/components/chat'
import { getAuthSession } from '@/lib/utils/auth'
import { generateId } from 'ai'
import { SearchLayout } from './search-layout'

export const maxDuration = 60

export default async function SearchPage(props: {
  searchParams: Promise<{ q: string }>
}) {
  const session = await getAuthSession()
  // console.log(session, ' session')

  const { q } = await props.searchParams
  if (!q) {
    // redirect('/')
  }

  const id = generateId(12)
  return (
    <SearchLayout>
      <Chat id={id} query={q} />
    </SearchLayout>
  )
}
