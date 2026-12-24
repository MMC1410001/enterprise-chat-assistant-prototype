import { deleteChat } from '@/lib/actions/chat-db'
import { getAuthSession } from '@/lib/utils/auth'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
    try {
        const session = await getAuthSession()

        // Check if user is authenticated
        if (!session?.user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            )
        }

        // Get the thread ID from the request body
        const { threadId } = await req.json()

        if (!threadId) {
            return NextResponse.json(
                { error: 'Thread ID is required' },
                { status: 400 }
            )
        }

        // Delete the chat thread
        const success = await deleteChat(threadId, session.user.id)

        if (success) {
            return NextResponse.json({ success: true })
        } else {
            return NextResponse.json(
                { error: 'Failed to delete chat' },
                { status: 500 }
            )
        }
    } catch (error) {
        console.error('Error in chat delete API:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}