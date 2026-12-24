// app/actions/chat.ts
"use server";

import { retrieveSupabase, retrieveSupabaseSpaceDocuments } from "@/app/actions/retrieve-supabase";
import { queryGPT } from "@/lib/llm/openai";
import { Message } from "ai";
//@ts-ignore
import prisma from "@/lib/singletons/prisma";
import { refineSearchQuery } from "@/lib/tools/refine-search-query";
import { ChatOpenAI } from "@langchain/openai";
import TurndownService from 'turndown';
import retrieveQdrant from "./retrieve-qdrant";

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

const fetchSpaceDetails = async (spaceId: string) => {
    return await prisma.space.findUnique({
        where: { id: spaceId },
        select: {
            name: true,
            description: true
        }
    })
}

export async function chatAction({
  spaceId,
  threadId,
  messages,
  toWebSearch,
  toUseKB,
  currentPRFAQ
}: {
  spaceId: string;
  threadId: string;
  messages: Message[];
  toWebSearch: boolean;
  toUseKB: boolean;
  currentPRFAQ: string | null;
}): Promise<ReadableStream> {
  try {
    // Initialize the OpenAI model for query refinement
    const model = new ChatOpenAI({
      modelName: "gpt-3.5-turbo",
      temperature: 0.3
    });

    // Refine the search query using conversation context
    const refinedQuery = await refineSearchQuery(messages as any, model);

    // Use the refined query for all searches
    const retrievedContext = await retrieveSupabase(refinedQuery, threadId);
    const retrievedContextFromSpaceDocuments = await retrieveSupabaseSpaceDocuments(refinedQuery, spaceId);

    const retrievedFromQdrant = toUseKB ? await retrieveQdrant({ query: refinedQuery }) : "";
    const searchResults = toWebSearch ? await webSearch(refinedQuery) : [];

    const spaceDetails = await fetchSpaceDetails(spaceId);
    const formattedSpaceDetails = `Space Name: ${spaceDetails?.name}, Space Description: ${spaceDetails?.description}`;

    const responseStream = await queryGPT({
      context: `The Project space details are: ${formattedSpaceDetails},\n
                Context from Attached Documents in the thread: ${retrievedContext},\n
                Context from Attached Documents in the space: ${retrievedContextFromSpaceDocuments},\n
                Context from 'acmefinance' Knowledge base: ${retrievedFromQdrant}\n
                Current PRFAQ Document is: ${currentPRFAQ}\n`,
      searchResults,
      messages: messages as any[],
    });

    const encoder = new TextEncoder();

    return new ReadableStream({
      async start(controller) {
        for await (const chunk of responseStream) {
          // @ts-ignore
          const content = chunk.choices[0]?.delta?.content || '';
          controller.enqueue(encoder.encode(content));
        }
        controller.close();
      }
    });
  } catch (error) {
    const encoder = new TextEncoder();
    return new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode("Error processing your request"));
        controller.close();
      }
    });
  }
}