import { ScrapeWebsiteTool } from "@/lib/tools/scrape-website";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { website_url } = body;

        if (!website_url) {
            return NextResponse.json({ error: "Missing website_url in request body." }, { status: 400 });
        }

        const instanceOfScrapeWebsiteTool = new ScrapeWebsiteTool();
        const response = await instanceOfScrapeWebsiteTool._call(JSON.stringify({ website_url }));

        return NextResponse.json({ results: response });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || "Something went wrong" }, { status: 500 });
    }
}

// export async function GET(req: NextRequest) {
//     const instanceOfQdrantTool = new ScrapeWebsiteTool()
//     const response = await instanceOfQdrantTool._call({website_url:'https://www.wikipedia.org/'});
//     return NextResponse.json({ query: 'Hello query recveived', results: response})
// }