import { getUsdToInrRate } from "@/lib/constants/get-conversion-rates";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const rate = await getUsdToInrRate();
    return NextResponse.json({ results: rate })
}