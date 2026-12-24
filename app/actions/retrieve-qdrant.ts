"use server"

import openai, { generateOpenAIEmbedding } from '@/lib/singletons/openai';
import { QdrantClient } from '@qdrant/js-client-rest';

const client = new QdrantClient({ url: `http://203.0.113.10/6333` });

export default async function retrieveQdrant({ query }: { query: string }) {
  try {

    const queryEmbedding = await generateOpenAIEmbedding({ text: query});
    
    const results = await client.search('1F_KB_BASE_PF', {
      vector: queryEmbedding,
      limit: 5,
    });

    const formattedResults = results.map((result: any, index: number) => `1F Context: ${result.payload.text}\n`).join(', ')

    // console.log('Search results:', formattedResults);
    return formattedResults;
  } catch (error) {
    console.error('Error during search:', error);
    throw error;
  }
}