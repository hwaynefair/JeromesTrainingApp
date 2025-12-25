import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { videoId, currentChapterId, completed } = await request.json();

    if (!videoId) {
      return NextResponse.json(
        { error: "videoId is required" },
        { status: 400 }
      );
    }

    // Check if progress exists
    const existingProgress = await prisma.userProgress.findUnique({
      where: {
        userId_videoId: {
          userId: (session.user as any).id,
          videoId,
        },
      },
    });

    let progress;
    if (existingProgress) {
      // Update existing progress
      progress = await prisma.userProgress.update({
        where: { id: existingProgress.id },
        data: {
          currentChapterId: currentChapterId || existingProgress.currentChapterId,
          completed: completed ?? existingProgress.completed,
          completedAt: completed ? new Date() : existingProgress.completedAt,
          lastAccessedAt: new Date(),
        },
      });
    } else {
      // Create new progress
      progress = await prisma.userProgress.create({
        data: {
          userId: (session.user as any).id,
          videoId,
          currentChapterId: currentChapterId || null,
          completed: completed ?? false,
          completedAt: completed ? new Date() : null,
        },
      });
    }

    return NextResponse.json({ progress });
  } catch (error) {
    console.error("Error updating progress:", error);
    return NextResponse.json(
      { error: "Failed to update progress" },
      { status: 500 }
    );
  }
}