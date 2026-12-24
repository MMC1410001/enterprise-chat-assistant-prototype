import { deleteThread } from '@/lib/actions/space'
import { getAuthSession } from '@/lib/utils/auth'
import { NextRequest, NextResponse } from 'next/server'

export async function DELETE(req: NextRequest) {
  try {
    const session = await getAuthSession()
    // @ts-ignore
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    // Get query params
    const url = new URL(req.url)
    const threadId = url.searchParams.get('threadId')

    if (!threadId) {
      return NextResponse.json({ success: false, error: 'Thread ID is required' }, { status: 400 })
    }

    const success = await deleteThread(threadId)

    return NextResponse.json({ success })
  } catch (error: any) {
    console.error('Error in thread-delete endpoint:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}