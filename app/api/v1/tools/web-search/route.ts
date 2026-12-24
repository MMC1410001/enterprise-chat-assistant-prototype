import { WebTrustedSearchTool } from "@/lib/tools/web-search";
import { BraveSearchInput } from "@/lib/types/index";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const {
            query,
            read_content = true,
            top_k = 5,
            selectedDomains = [""]
        } = body;

        if (!query) {
            return NextResponse.json({ error: "Missing query in request body." }, { status: 400 });
        }

        const instanceOfWebTrustedSearchTool = new WebTrustedSearchTool();
        const response = await instanceOfWebTrustedSearchTool._call(JSON.stringify({
            query,
            read_content,
            top_k,
            selectedDomains,
        } as BraveSearchInput));

        return NextResponse.json({ results: response });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || "Something went wrong" }, { status: 500 });
    }
}

// export async function GET(req: NextRequest) {
//     const instanceOfQdrantTool = new WebTrustedSearchTool()
//     const response = await instanceOfQdrantTool._call(JSON.stringify({query:'What is P2P Lending', read_content: true, top_k: 5, selectedDomains:["rbi.org.in","sebi.gov.in", "acmefinance.co.in"]}));
//     return NextResponse.json({ query: 'Hello query recveived', results: response})
// }
