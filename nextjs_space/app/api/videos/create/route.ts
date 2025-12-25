import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { title, description, cloud_storage_path, isPublic, duration } =
      await request.json();

    if (!title || !cloud_storage_path) {
      return NextResponse.json(
        { error: "title and cloud_storage_path are required" },
        { status: 400 }
      );
    }

    const video = await prisma.video.create({
      data: {
        title,
        description: description || "",
        cloud_storage_path,
        isPublic: isPublic ?? true,
        duration: duration || null,
        uploadedById: (session.user as any).id,
        processed: false,
      },
    });

    return NextResponse.json({ video });
  } catch (error) {
    console.error("Error creating video:", error);
    return NextResponse.json(
      { error: "Failed to create video" },
      { status: 500 }
    );
  }
}