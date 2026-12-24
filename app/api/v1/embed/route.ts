import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs/promises";
import path from "path";
import mammoth from "mammoth";
// @ts-ignore
import pdfParse from "pdf-parse/lib/pdf-parse" // importing this way because was having error: https://gitlab.com/autokent/pdf-parse/-/issues/24
import { supabase, supabaseEmbedding } from "@/lib/utils/supabase";

enum IncludeEnum {
  Embeddings = "embeddings",
  Metadatas = "metadatas",
  Documents = "documents",
}

async function extractTextFromFile(file: any): Promise<string> {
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

export function GET(request: NextRequest){
    return NextResponse.json({ message: "Embedding generator endpoint"})
}

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const chatId = request.headers.get("X-Chat-ID");

        // Get all files from the form data
        const files: any[] = [];
        for (const [key, value] of formData.entries()) {
            if (value) {
                files.push(value);
            }
        }

        if (files.length === 0) {
            throw new Error("No files uploaded");
        }

        const results = [];
        const errors = [];
        const collectionName = `chat_${chatId}`; // chat's id, referring user's window of chat

        // Process each file
        for (const file of files) {
            try {
                let text = await extractTextFromFile(file);
                text = text.replace(/[^\x20-\x7E]/g, '');

                if (!text.trim()) {
                    errors.push({ file: file.name, error: "Empty or unreadable file" });
                    continue;
                }

                const supabaseEmbeddings = await supabaseEmbedding(text);

                const { data, error } = await supabase
                    .from('general_documents')
                    .insert([{
                        chatid: chatId,
                        content: text,
                        embedding: supabaseEmbeddings,
                        meta: {
                            file_name: file.name,
                            chatId: chatId
                        }
                    }]);

                if (error) {
                    console.log(error, ' error from supabase');
                    errors.push({ file: file.name, error: error.message });
                } else {
                    results.push({ id: file.name, success: true });
                }
            } catch (fileError: any) {
                console.error(`Error processing file ${file.name}:`, fileError);
                errors.push({ file: file.name, error: fileError.message || "Failed to process file" });
            }
        }

        // Return combined results
        return NextResponse.json({
            success: results.length > 0,
            results,
            errors: errors.length > 0 ? errors : undefined,
            collectionId: collectionName,
            totalProcessed: results.length,
            totalFailed: errors.length
        });

        // Commented code removed for clarity
    } catch (error) {
        console.error("Upload error:", error);
        return NextResponse.json({
            success: false,
            error: "Internal Server Error"
        }, { status: 500 });
    }
}