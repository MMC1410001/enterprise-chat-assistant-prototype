import openai from "@/lib/singletons/openai";
import { ChatCompletionChunk } from "openai/resources/index.mjs";

interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function queryGPT({
    context,
    searchResults,
    messages,
} : {
    context: string,
    searchResults: any[],
    messages: Message[]
}): Promise<AsyncIterable<ChatCompletionChunk>> {
  try {
    const systemMessage: Message = {
      role: "system",
      content: `Context: ${context}\n
      ${searchResults ? `Search Results: ${JSON.stringify(searchResults)}` : ""}\n
        Instructions: You are an ACMEASSIST, an AI assistant for acmefinance. Answer the user's questions based on the provided context and search results. If the context is not sufficient, ask for more information.\n
        If asked to generate documents, reply with "use @generate command and press tab to generate".\n"
        For your Information: Today's date is ${new Date(Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}.\n
        Please provide a detailed and informative response. If you cannot answer, say "I don't know".\n
        Format your response in Markdown. Use headings, bullet points, and code blocks where appropriate.\n
        `,
      };

    const chatMessages: Message[] = [systemMessage, ...messages];

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: chatMessages,
      temperature: 0.7,
      stream: true,
    });

    return response
  } catch (error) {
    console.error("Error in queryGPT:", error);
    throw new Error("Failed to get response from OpenAI API");
  }
}