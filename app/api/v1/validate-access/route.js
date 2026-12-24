import prisma from "@/lib/singletons/prisma";
import { authOptions } from "@/lib/utils/auth";
import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { spaceId, threadId } = await req.json();

    // Check if user is a member of the space
    const spaceMember = await prisma.spaceMember.findFirst({
      where: {
        spaceId: spaceId,
        userId: session.user.id,
      },
    });

    if (!spaceMember) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // Check if thread exists and belongs to the space
    const thread = await prisma.thread.findFirst({
      where: {
        id: threadId,
        spaceId: spaceId,
      },
    });

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}