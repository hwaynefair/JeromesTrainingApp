import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { completeMultipartUpload } from "@/lib/s3";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { cloud_storage_path, uploadId, parts } = await request.json();

    if (!cloud_storage_path || !uploadId || !parts) {
      return NextResponse.json(
        { error: "cloud_storage_path, uploadId, and parts are required" },
        { status: 400 }
      );
    }

    await completeMultipartUpload(cloud_storage_path, uploadId, parts);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error completing multipart upload:", error);
    return NextResponse.json(
      { error: "Failed to complete upload" },
      { status: 500 }
    );
  }
}