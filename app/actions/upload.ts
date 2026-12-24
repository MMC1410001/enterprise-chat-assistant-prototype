'use server';

import { ChromaClient } from "chromadb";
import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs/promises";
import path from "path";
import mammoth from "mammoth";
//@ts-ignore
import pdfParse from "pdf-parse/lib/pdf-parse" // importing this way because was having error: https://gitlab.com/autokent/pdf-parse/-/issues/24
import { createCollection } from "@/lib/singletons/chroma";
import { chromaEmbeddingFunction } from "@/lib/singletons/gemini";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string);
const model = genAI.getGenerativeModel({ model: "text-embedding-004" });


async function extractTextFromFile(file: File): Promise<string> {
  const filePath = path.join("/tmp", file.name);
  const arrayBuffer = await file.arrayBuffer();
  await fs.writeFile(filePath, Buffer.from(arrayBuffer));

  let text = "";
  if (file.name.endsWith(".pdf")) {
    const data = await pdfParse(await fs.readFile(filePath));
    text = data.text;
  } else if (file.name.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ path: filePath });
    text = value;
  }
  await fs.unlink(filePath);
  return text;
}

async function generateEmbedding(text: string) {
  const { embedding } = await model.embedContent(text);
  return embedding.values;
}

export async function uploadFile(formData: FormData, chatId: string) {
  try {
    const file = formData.get("file") as File;
    if (!file) {
      throw new Error("No file uploaded");
    }

    const text = await extractTextFromFile(file);
    if (!text.trim()) {
      throw new Error("Empty or unreadable file");
    }
    const textToEmbed = text.replace("\n", ' ').split(' ') // Clean text input=
    

    const embeddings = await chromaEmbeddingFunction(textToEmbed); // Generate embeddings
    // if (embeddings.length !== textToEmbed.length) {
    //   throw new Error(
    //     `Embedding mismatch: Expected ${textToEmbed.length}, got ${embeddings.length}`
    //   );
    // }

    const collectionName = `chat_${chatId}`; // basically chat's id, referring user's window of chat like /VZRdTl73z1WaFDSv

    const collection = await createCollection(collectionName);

    const ids = textToEmbed.map((_, index) => `${file.name}-${index}`); 
    const metadatas = textToEmbed.map((_, index) => ({
      fileName: file.name,
      chunkIndex: index,
      uploadedAt: new Date().toISOString(),
    }));

    const res = await collection.add({
      ids,
      embeddings,
      metadatas,
    });

    console.log(res, ' res from collection adding')

    return { success: true, id: file.name };
  } catch (error) {
    console.error("Upload error in action:", error);
    throw new Error("Internal Server Error");
  }
}
