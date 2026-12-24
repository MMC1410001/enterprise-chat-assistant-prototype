import { deleteSpace } from '@/lib/actions/space';
import { authOptions } from '@/lib/utils/auth';
import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(request: NextRequest) {
  try {
    // Get the authenticated user session
    const session = await getServerSession(authOptions) as Session | null
    
    //Check if user is authenticated
    if (!session?.user?.id) {
      return NextResponse.json({
        success: false,
        error: "Unauthorized: You must be signed in to delete a space"
      }, { status: 401 })
    }

    // Get the spaceId from the URL query parameters
    const { searchParams } = new URL(request.url)
    const spaceId = searchParams.get('spaceId')

    if (!spaceId) {
      return NextResponse.json({
        success: false,
        error: "Space ID is required"
      }, { status: 400 })
    }

    // Call the deleteSpace function
    await deleteSpace(spaceId)

    return NextResponse.json({
      success: true,
      message: "Space deleted successfully"
    })
  } catch (error: any) {
    console.error("Error deleting space:", error)
    return NextResponse.json({
      success: false,
      error: error.message || "Internal Server Error"
    }, { status: error.message.includes('Unauthorized') ? 403 : 500 })
  }
}