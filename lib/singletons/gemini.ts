"use server"

import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleGenerativeAiEmbeddingFunction, OpenAIEmbeddingFunction } from "chromadb";
import OpenAI from "openai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);
const model = genAI.getGenerativeModel({ model: "text-embedding-004" });


export async function generateEmbedding(text: string) {
    const { embedding } = await model.embedContent(text);
    return embedding.values;
  }

export async function chromaEmbeddingFunction(texts: string[]) {

  
  const cleanTexts = texts
  .map(text => text.replace(/\s+/g, ' ').trim())
  .filter(text => text.length > 0); 
  
  if (cleanTexts.length === 0) {
    throw new Error("Invalid input: All texts are empty or whitespace.");
  }

  const openAIEmbedder = new OpenAIEmbeddingFunction({
    openai_api_key: process.env.OPENAI_API_KEY as string,
    openai_model: "text-embedding-ada-002",
  });
  
  console.log(cleanTexts, 'Texts to be converted to embeddings');

  try {
    const embeddings = await openAIEmbedder.generate(cleanTexts);
    
    // if (embeddings.length !== cleanTexts.length) {
    //   throw new Error(
    //     `Embedding mismatch: Expected ${cleanTexts.length}, got ${embeddings.length}`
    //   );
    // }

    return embeddings;
  } catch (error) {
    console.error("Error generating OpenAI embeddings:", cleanTexts);
    throw error;
  }
}