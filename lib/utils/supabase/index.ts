import { createClient } from '@supabase/supabase-js'
import OpenAI from "openai";
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY});

export const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);


export async function supabaseEmbedding(textToEmbed: string) {
    if (textToEmbed.length === 0) {
        throw new Error("Invalid input: All texts are empty or whitespace.");
      }
      try {
        const embeddings = await openai.embeddings.create({
            model: "text-embedding-ada-002",
            input: textToEmbed,
            encoding_format: "float",
          });
        // console.log(' supabase embeddings', embeddings.data[0].embedding)
        return embeddings.data[0].embedding;
      } catch (error) {
        console.error("Error generating OpenAI embeddings:", textToEmbed);
        throw error;
      }
}