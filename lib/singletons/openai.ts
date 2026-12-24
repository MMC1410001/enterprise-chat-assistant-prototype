import OpenAI from "openai";

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

export default openai;

export async function generateOpenAIEmbedding({ text, model = "text-embedding-ada-002"} : { text: string, model?: string }): Promise<number[]> {
    try {
      const response = await openai.embeddings.create({
        model: model,
        input: text,
      });
      
      return response.data[0].embedding;
    } catch (error) {
      console.error('Error generating embedding:', error);
      throw error;
    }
}