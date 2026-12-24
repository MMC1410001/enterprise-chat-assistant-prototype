import { QdrantTool } from "@/lib/tools/qdrant-tool";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const {
            question,
            selectedDomains = [],
            topK = 5,
            collectionName
        } = body;

        if (!question) {
            return NextResponse.json({ error: "Missing question in request body." }, { status: 400 });
        }

        const instanceOfQdrantTool = new QdrantTool();

        const response = await instanceOfQdrantTool._call(
            JSON.stringify({ question, selectedDomains, topK, collectionName })
        );

        return NextResponse.json({ results: response });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || "Something went wrong" }, { status: 500 });
    }
}

// export async function GET(req: NextRequest) {
//     const instanceOfQdrantTool = new QdrantTool()
//     const response = await instanceOfQdrantTool._call(JSON.stringify({ question: "What is P2P Lending", topK: 5, selectedDomains: ["acmefinance.co.in"], collectionName: '1F_KB_BASE_PF' }));
//     return NextResponse.json({ query: 'Hello query recveived', results: response })
// }