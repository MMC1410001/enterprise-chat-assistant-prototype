'use server'

import { supabase, supabaseEmbedding } from '@/lib/utils/supabase'

export async function retrieveSupabase(input: string, chatId: string, topK: number = 2) {
  // console.log(input, 'input to be embed in retrieve-supabase.ts')
  const queryEmbedding = await supabaseEmbedding(input)

  const { data, error } = await supabase.rpc('search_general_documents', {
    query_embedding: queryEmbedding,
    match_threshold: 0.58,
    match_count: topK,
    filter: { chatid: chatId }
  })

  // console.log(data, ' data from supabase from retrieve-supabase.ts') 

  if (error) {
    console.log(error, ' error from supabase from retrieve-supabase.ts')
  }
  const toReturn = data?.map((item: any, index: number) => `Upload Context: ${item.content}`).join(', ')
  return toReturn
}
export async function retrieveSupabaseSpaceDocuments(input: string, spaceId: string, topK: number = 2) {
  // console.log(input, 'input to be embed in retrieve-supabase.ts')
  const queryEmbedding = await supabaseEmbedding(input)

  const { data, error } = await supabase.rpc('search_space_documents', {
    query_embedding: queryEmbedding,
    match_threshold: 0.58,
    match_count: topK,
    filter: { spaceid: spaceId }
  })

  // console.log(data, ' data from supabase from retrieve-supabase.ts') 

  if (error) {
    console.log(error, ' error from supabase from retrieve-supabase.ts')
  }
  const toReturn = data?.map((item: any, index: number) => `Upload Context: ${item.content}`).join(', ')
  return toReturn
}
