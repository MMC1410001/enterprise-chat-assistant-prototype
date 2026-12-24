import fs from "fs/promises";
import mammoth from "mammoth";
import { NextRequest, NextResponse } from "next/server";
import path from "path";
// @ts-ignore
import pdfParse from "pdf-parse/lib/pdf-parse"; // importing this way because was having error: https://gitlab.com/autokent/pdf-parse/-/issues/24
import { supabase, supabaseEmbedding } from "@/lib/utils/supabase";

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

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const spaceId = url.searchParams.get('spaceId');

    if (!spaceId) {
      return NextResponse.json({
        success: false,
        error: "Space ID is required"
      }, { status: 400 });
    }

   
    // Fetch documents from Supabase
    const { data, error } = await supabase
      .from('space_documents')
      .select('*')
      .eq('spaceid', spaceId);

    if (error) {
      console.error('Error fetching documents from Supabase:', error);
      return NextResponse.json({
        success: false,
        error: "Failed to fetch documents"
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      documents: data
    });
  } catch (error) {
    console.error("Error fetching documents:", error);
    return NextResponse.json({
      success: false,
      error: "Internal Server Error"
    }, { status: 500 });
  }
}
 
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const spaceId = request.headers.get("X-Space-ID");

    if (!spaceId) {
      return NextResponse.json({
        success: false,
        error: "Space ID is required"
      }, { status: 400 });
    }

    // Get all files from the form data
    const files: any[] = [];
    let spaceDetails = null;
    
    for (const [key, value] of formData.entries()) {
      if (value) {
        files.push(value);
      } else if (key === 'spaceDetails' && typeof value === 'string') {
        try {
          spaceDetails = JSON.parse(value);
        } catch (e) {
          console.error('Error parsing spaceDetails JSON:', e);
        }
      }
    }

    if (files.length === 0) {
      throw new Error("No files uploaded");
    }

    const results = [];
    const errors = [];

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
          .from('space_documents')
          .insert([{
            spaceid: spaceId,
            filename: file.name,
            embedding: supabaseEmbeddings,
            content: text,
            meta: {
              spaceid: spaceId, // Keep the original ID in meta
              filename: file.name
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

    // If space details were provided, update them as well
    let spaceUpdateResult = null;
    if (spaceDetails && spaceDetails.spaceId === spaceId) {
      try {
        // Fetch the current space to check if it exists
        const { data: existingSpace, error: fetchError } = await supabase
          .from('spaces')
          .select('*')
          .eq('spaceid', spaceId)
          .single();

        if (fetchError || !existingSpace) {
          errors.push({ type: 'space', error: "Space not found" });
        } else {
          // Prepare update data
          const updateData: any = {};
          
          // Update details if provided
          if (spaceDetails.details) {
            updateData.details = {
              ...existingSpace.details,
              ...spaceDetails.details
            };
          }

          // Update links if provided
          if (spaceDetails.links) {
            updateData.links = spaceDetails.links;
          }

          // Update the space in Supabase
          const { data: updatedSpace, error: updateError } = await supabase
            .from('spaces')
            .update(updateData)
            .eq('spaceid', spaceId)
            .select()
            .single();

          if (updateError) {
            console.error('Error updating space details in Supabase:', updateError);
            errors.push({ type: 'space', error: "Failed to update space details" });
          } else {
            spaceUpdateResult = {
              id: updatedSpace.spaceid,
              success: true
            };
          }
        }
      } catch (spaceError: any) {
        console.error("Error updating space details:", spaceError);
        errors.push({ type: 'space', error: spaceError.message || "Failed to update space details" });
      }
    }

    // Return combined results
    return NextResponse.json({
      success: results.length > 0 && (!spaceDetails || spaceUpdateResult !== null),
      results,
      spaceUpdateResult,
      errors: errors.length > 0 ? errors : undefined,
      spaceId,
      totalProcessed: results.length,
      totalFailed: errors.length
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({
      success: false,
      error: "Internal Server Error"
    }, { status: 500 });
  }
}
