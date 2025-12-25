"use client";

import { useState, useRef, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import { Upload, Video, Loader2, CheckCircle, LogOut, AlertCircle } from "lucide-react";

export default function UploadPage() {
  const { data: session, status } = useSession() || {};
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState("");
  const [videoId, setVideoId] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      // Check if file is a video
      if (!selectedFile.type.startsWith("video/")) {
        toast.error("Please select a video file");
        return;
      }
      setFile(selectedFile);
      // Auto-fill title with filename (without extension)
      if (!title) {
        const filename = selectedFile.name.replace(/\.[^/.]+$/, "");
        setTitle(filename);
      }
    }
  };

  const handleUpload = async () => {
    if (!file || !title) {
      toast.error("Please select a video and provide a title");
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const fileSizeInMB = file.size / (1024 * 1024);
      let cloudStoragePath = "";

      if (fileSizeInMB <= 100) {
        // Single-part upload for files <= 100MB
        toast.success("Starting upload...");
        
        // Initiate upload (we'll use multipart for simplicity in all cases)
        const initiateResponse = await fetch("/api/upload/multipart/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            isPublic: true,
          }),
        });

        if (!initiateResponse.ok) {
          throw new Error("Failed to initiate upload");
        }

        const { uploadId, cloud_storage_path } = await initiateResponse.json();
        cloudStoragePath = cloud_storage_path;

        // Upload as single part
        const partResponse = await fetch("/api/upload/multipart/part", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cloud_storage_path,
            uploadId,
            partNumber: 1,
          }),
        });

        if (!partResponse.ok) {
          throw new Error("Failed to get upload URL");
        }

        const { presignedUrl } = await partResponse.json();

        // Upload file
        const uploadResponse = await fetch(presignedUrl, {
          method: "PUT",
          body: file,
          headers: {
            "Content-Type": file.type,
          },
        });

        if (!uploadResponse.ok) {
          throw new Error("Failed to upload file");
        }

        const etag = uploadResponse.headers.get("ETag");
        if (!etag) {
          throw new Error("Failed to get ETag");
        }

        setUploadProgress(100);

        // Complete upload
        const completeResponse = await fetch("/api/upload/multipart/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cloud_storage_path,
            uploadId,
            parts: [{ ETag: etag, PartNumber: 1 }],
          }),
        });

        if (!completeResponse.ok) {
          throw new Error("Failed to complete upload");
        }
      } else {
        // Multipart upload for files > 100MB
        toast.success("Starting multipart upload...");
        
        const initiateResponse = await fetch("/api/upload/multipart/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            isPublic: true,
          }),
        });

        if (!initiateResponse.ok) {
          throw new Error("Failed to initiate upload");
        }

        const { uploadId, cloud_storage_path } = await initiateResponse.json();
        cloudStoragePath = cloud_storage_path;

        // Split file into chunks (100MB each)
        const chunkSize = 100 * 1024 * 1024; // 100MB
        const totalChunks = Math.ceil(file.size / chunkSize);
        const parts = [];

        for (let partNumber = 1; partNumber <= totalChunks; partNumber++) {
          const start = (partNumber - 1) * chunkSize;
          const end = Math.min(start + chunkSize, file.size);
          const chunk = file.slice(start, end);

          // Get presigned URL for this part
          const partResponse = await fetch("/api/upload/multipart/part", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              cloud_storage_path,
              uploadId,
              partNumber,
            }),
          });

          if (!partResponse.ok) {
            throw new Error(`Failed to get presigned URL for part ${partNumber}`);
          }

          const { presignedUrl } = await partResponse.json();

          // Upload chunk
          const uploadResponse = await fetch(presignedUrl, {
            method: "PUT",
            body: chunk,
          });

          if (!uploadResponse.ok) {
            throw new Error(`Failed to upload part ${partNumber}`);
          }

          const etag = uploadResponse.headers.get("ETag");
          if (!etag) {
            throw new Error(`Failed to get ETag for part ${partNumber}`);
          }

          parts.push({ ETag: etag, PartNumber: partNumber });

          // Update progress
          const progress = Math.round((partNumber / totalChunks) * 100);
          setUploadProgress(progress);
        }

        // Complete multipart upload
        const completeResponse = await fetch("/api/upload/multipart/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cloud_storage_path,
            uploadId,
            parts,
          }),
        });

        if (!completeResponse.ok) {
          throw new Error("Failed to complete upload");
        }
      }

      toast.success("Video uploaded successfully!");

      // Get video duration
      const videoElement = document.createElement("video");
      videoElement.preload = "metadata";
      videoElement.src = URL.createObjectURL(file);

      const duration = await new Promise<number>((resolve) => {
        videoElement.onloadedmetadata = () => {
          resolve(videoElement.duration);
          URL.revokeObjectURL(videoElement.src);
        };
      });

      // Create video record
      const createResponse = await fetch("/api/videos/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          cloud_storage_path: cloudStoragePath,
          isPublic: true,
          duration,
        }),
      });

      if (!createResponse.ok) {
        throw new Error("Failed to create video record");
      }

      const { video } = await createResponse.json();
      setVideoId(video.id);

      // Start processing
      setUploading(false);
      setProcessing(true);
      setProcessingStatus("Starting video processing...");

      // Process video (transcription, chapter detection, quiz generation)
      const processResponse = await fetch("/api/videos/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: video.id }),
      });

      if (!processResponse.ok) {
        throw new Error("Failed to start processing");
      }

      // Read streaming response
      const reader = processResponse.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        let partialRead = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          partialRead += decoder.decode(value, { stream: true });
          let lines = partialRead.split('\n');
          partialRead = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') {
                continue;
              }
              try {
                const parsed = JSON.parse(data);
                if (parsed.status === 'processing') {
                  setProcessingStatus(parsed.message || 'Processing...');
                } else if (parsed.status === 'completed') {
                  setProcessing(false);
                  toast.success("Video processed successfully! Redirecting...");
                  setTimeout(() => {
                    router.push(`/watch/${video.id}`);
                  }, 1500);
                  return;
                } else if (parsed.status === 'error') {
                  throw new Error(parsed.message || 'Processing failed');
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error(error instanceof Error ? error.message : "Upload failed");
      setUploading(false);
      setProcessing(false);
    }
  };

  const handleSignOut = async () => {
    await signOut({ redirect: true, callbackUrl: "/" });
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-12">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Upload Video
          </h1>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 px-4 py-2 bg-white rounded-lg shadow hover:shadow-lg transition-all text-gray-700 hover:text-gray-900"
          >
            <LogOut className="h-5 w-5" />
            Sign Out
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white/80 backdrop-blur-sm rounded-lg shadow-xl p-8"
        >
          {!uploading && !processing && (
            <>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Video File
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center cursor-pointer hover:border-blue-500 transition-colors"
                >
                  {file ? (
                    <div className="flex items-center justify-center gap-3">
                      <Video className="h-8 w-8 text-blue-600" />
                      <div>
                        <p className="text-lg font-semibold text-gray-900">{file.name}</p>
                        <p className="text-sm text-gray-600">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-lg font-semibold text-gray-900 mb-2">
                        Click to select a video
                      </p>
                      <p className="text-sm text-gray-600">
                        Recommended: 5-10 minute instructional videos
                      </p>
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div className="mb-6">
                <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                  Title *
                </label>
                <input
                  id="title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Enter video title"
                  required
                />
              </div>

              <div className="mb-8">
                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                  Description (optional)
                </label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Describe what this video teaches"
                />
              </div>

              <button
                onClick={handleUpload}
                disabled={!file || !title}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-4 rounded-lg transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg flex items-center justify-center gap-2"
              >
                <Upload className="h-5 w-5" />
                Upload and Process Video
              </button>
            </>
          )}

          {uploading && (
            <div className="text-center py-12">
              <Loader2 className="h-16 w-16 text-blue-600 animate-spin mx-auto mb-6" />
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">Uploading Video...</h3>
              <div className="max-w-md mx-auto">
                <div className="bg-gray-200 rounded-full h-4 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-blue-600 to-purple-600 h-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
                <p className="text-gray-600 mt-2">{uploadProgress}% complete</p>
              </div>
            </div>
          )}

          {processing && (
            <div className="text-center py-12">
              <Loader2 className="h-16 w-16 text-purple-600 animate-spin mx-auto mb-6" />
              <h3 className="text-2xl font-semibold text-gray-900 mb-4">Processing Video...</h3>
              <p className="text-gray-600 mb-4">{processingStatus}</p>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 max-w-md mx-auto">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-blue-900 text-left">
                    This may take a few minutes. We're transcribing your video, detecting chapters, and generating quiz questions.
                  </p>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}