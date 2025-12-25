import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPresignedUrlForPart } from "@/lib/s3";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { cloud_storage_path, uploadId, partNumber } = await request.json();

    if (!cloud_storage_path || !uploadId || !partNumber) {
      return NextResponse.json(
        { error: "cloud_storage_path, uploadId, and partNumber are required" },
        { status: 400 }
      );
    }

    const presignedUrl = await getPresignedUrlForPart(
      cloud_storage_path,
      uploadId,
      partNumber
    );

    return NextResponse.json({ presignedUrl });
  } catch (error) {
    console.error("Error getting presigned URL for part:", error);
    return NextResponse.json(
      { error: "Failed to get presigned URL" },
      { status: 500 }
    );
  }
}