import { retrieveSupabase } from '@/app/actions/retrieve-supabase'
import { saveChat } from '@/lib/actions/chat-db'
import { createacmefinanceAgent } from '@/lib/agents/acmefinance'
import { createFinanceAgent } from '@/lib/agents/finance'
import { createManualToolStreamResponse } from '@/lib/streaming/create-manual-tool-stream'
import { createToolCallingStreamResponse } from '@/lib/streaming/create-tool-calling-stream'
import { getAuthSession } from '@/lib/utils/auth'
import { isProviderEnabled, isToolCallSupported } from '@/lib/utils/registry'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

export const maxDuration = 30

// const DEFAULT_MODEL = 'openai:gpt-4o-mini'
const DEFAULT_MODEL = 'google:gemini-2.0-flash'

export async function POST(req: Request) {
  try {
    const { messages, id: chatId, useAgent, deepSearch } = await req.json()
    const referer = req.headers.get('referer')
    const isSharePage = referer?.includes('/share/')
    const session = await getAuthSession()
    // @ts-ignore
    const userId = session?.user?.id

    // console.log(chatId, ' chatId in the api/chat')
    const retrievedContext = await retrieveSupabase(messages.slice(-1)[0].content, chatId);
    // console.log(retrievedContext, ' retrievedContext in backend')

    if (isSharePage) {
      return new Response('Chat API is not available on share pages', {
        status: 403,
        statusText: 'Forbidden'
      })
    }

    if (useAgent !== 'general') {
      const lastUserMessage = messages[messages.length - 1];
      let agentResponse = null;
      switch (useAgent) {
        case 'finance':
          agentResponse = await createFinanceAgent(messages[messages.length - 1].content, messages);
          break;
        case 'one_finance':
          agentResponse = await createacmefinanceAgent(messages[messages.length - 1].content, messages);
          break;
        // case 'devils_advocate':
        //   agentResponse = await createDevilsAdvocateAgent(messages[messages.length - 1].content, messages, deepSearch);
        //   break;
        // default:
        //   agentResponse = await createGeneralAgent(messages[messages.length - 1].content, messages, deepSearch);
        //   break;
      }

      await saveChat(
        // @ts-ignore
        {
          messages: messages,
          threadId: chatId,
          content: lastUserMessage.content,
          role: 'user',
          path: `/search/${chatId}`,
          title: useAgent,
          createdAt: new Date(),
          userId: userId || 'anonymous',
          type: useAgent 
        },
        userId || 'anonymous'
      )

      const assistantMessages = await saveChat(
        // @ts-ignore
        {
          messages: messages,
          threadId: chatId,
          content: agentResponse?.answer,
          role: 'assistant',
          path: `/search/${chatId}`,
          title: useAgent,
          createdAt: new Date(),
          userId: userId || 'anonymous'
        },
        userId || 'anonymous'
      )

      // Create a simple stream with just the content
      const stream = new ReadableStream({
        async start(controller) {
          const encoder = new TextEncoder();
          // Send the content directly without SSE formatting
          controller.enqueue(encoder.encode(agentResponse?.answer));
          controller.close();
        }
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
        }
      });

      return NextResponse.json(agentResponse?.answer, { status: 200, headers: { 'Content-Type': 'text/plain' } })
    }

    const cookieStore = await cookies()
    const searchMode = cookieStore.get('search-mode')?.value === 'true'
    // const model = modelFromCookie || DEFAULT_MODEL
    const model = DEFAULT_MODEL;
    const provider = model.split(':')[0]
    if (!isProviderEnabled(provider)) {
      return new Response(`Selected provider is not enabled ${provider}`, {
        status: 404,
        statusText: 'Not Found'
      })
    }

    const supportsToolCalling = isToolCallSupported(model)
    // console.log(supportsToolCalling, ' supports tool calling')
    return supportsToolCalling
      ? createToolCallingStreamResponse({
        messages,
        model,
        chatId,
        searchMode
      })
      : createManualToolStreamResponse({
        messages,
        model,
        chatId,
        searchMode,
        retrievedContext
      })
  } catch (error) {
    console.error('API route error:', error)
    return new Response(
      JSON.stringify({
        error:
          error instanceof Error
            ? error.message
            : 'An unexpected error occurred',
        status: 500
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    )
  }
}
