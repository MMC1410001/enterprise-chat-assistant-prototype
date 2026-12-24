import { headers } from 'next/headers'
import { retrieveSupabase } from '@/app/actions/retrieve-supabase';
import { NextResponse } from 'next/server';
//@ts-ignore
import TurndownService from 'turndown';
import { Message } from 'ai';
import { queryGPT } from '@/lib/llm/openai';

async function webSearch(searchQuery: string) {
    const turndownService = new TurndownService();
    
    const effectiveSearchDepth = 'advanced'
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
    const response = await fetch(`${baseUrl}/api/advanced-search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: searchQuery,
        maxResults: 5,
        searchDepth: effectiveSearchDepth,
      })
    })
    if (!response.ok) {
      throw new Error(
        `Advanced search API error: ${response.status} ${response.statusText}`
      )
    }
    const { results } = await response.json()
    const formattedResults = results.map((result: any) => {
        const turndownResult = turndownService.turndown(result.content);
        return {
            title: result.title,
            content: turndownResult,
            url: result.url
        }
    })
    return formattedResults
}

export async function POST(req: Request) {
  try {
    const headersList = await headers();

    const spaceId = headersList.get('x-space-id') as string;
    const threadId = headersList.get('x-thread-id') as string;
    const isSearchEnabled = headersList.get('x-web-search') as boolean | unknown;
    console.log(isSearchEnabled, ' isSearchEnabled')
    const { messages } = await req.json()
    const retrievedContext = await retrieveSupabase(messages.slice(-1)[0].content, threadId);
    
    const responseFromAI = await queryGPT({
        context: retrievedContext,
        searchResults: isSearchEnabled ? await webSearch(messages.slice(-1)[0].content) : false,
        messages: messages
    })

    return NextResponse.json({ message: responseFromAI }, { status: 200 });

  } catch (error) {
    console.error('Error in /api/pr/chat:', error);
    return NextResponse.json({ error: 'Internal Server Error', message: error }, { status: 500 });
  }
}
