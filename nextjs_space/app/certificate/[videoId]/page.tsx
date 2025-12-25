"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Award, Download, ArrowLeft, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

interface Video {
  id: string;
  title: string;
  description: string;
}

interface Progress {
  completedAt: string;
}

export default function CertificatePage({ params }: { params: { videoId: string } }) {
  const { data: session, status } = useSession() || {};
  const router = useRouter();
  const [video, setVideo] = useState<Video | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
      return;
    }

    if (status === "authenticated") {
      fetchData();
    }
  }, [status, params.videoId]);

  const fetchData = async () => {
    try {
      // Fetch video
      const videoResponse = await fetch(`/api/videos/${params.videoId}`);
      if (!videoResponse.ok) {
        throw new Error("Failed to fetch video");
      }
      const videoData = await videoResponse.json();
      setVideo(videoData);

      // Fetch progress
      const progressResponse = await fetch(`/api/progress/${params.videoId}`);
      if (!progressResponse.ok) {
        throw new Error("Failed to fetch progress");
      }
      const { progress: progressData } = await progressResponse.json();
      
      if (!progressData?.completed) {
        toast.error("You haven't completed this course yet");
        router.push(`/watch/${params.videoId}`);
        return;
      }
      
      setProgress(progressData);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load certificate");
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading || status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <div className="text-center">
          <Loader2 className="w-16 h-16 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading certificate...</p>
        </div>
      </div>
    );
  }

  if (!video || !progress) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <div className="text-center">
          <p className="text-gray-600">Certificate not found</p>
        </div>
      </div>
    );
  }

  const completionDate = new Date(progress.completedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      {/* Action Buttons - Hidden when printing */}
      <div className="print:hidden container mx-auto px-4 py-8 max-w-6xl">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.push("/upload")}
            className="flex items-center gap-2 text-gray-700 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
            Back to Upload
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold rounded-lg transition-all transform hover:scale-105 shadow-lg"
          >
            <Download className="h-5 w-5" />
            Print Certificate
          </button>
        </div>
      </div>

      {/* Certificate */}
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="bg-white rounded-lg shadow-2xl p-12 border-8 border-gradient-to-br from-blue-600 to-purple-600 relative overflow-hidden"
          style={{ borderImage: "linear-gradient(135deg, #2563eb, #9333ea) 1" }}
        >
          {/* Decorative elements */}
          <div className="absolute top-0 left-0 w-32 h-32 bg-blue-100 rounded-full -translate-x-16 -translate-y-16 opacity-50"></div>
          <div className="absolute bottom-0 right-0 w-40 h-40 bg-purple-100 rounded-full translate-x-20 translate-y-20 opacity-50"></div>

          {/* Content */}
          <div className="relative z-10 text-center">
            {/* Award Icon */}
            <div className="flex justify-center mb-6">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-purple-500 rounded-full flex items-center justify-center shadow-lg">
                <Award className="h-14 w-14 text-white" />
              </div>
            </div>

            {/* Title */}
            <h1 className="text-5xl font-bold text-gray-900 mb-4">
              Certificate of Completion
            </h1>
            <div className="w-32 h-1 bg-gradient-to-r from-blue-600 to-purple-600 mx-auto mb-8"></div>

            {/* Body Text */}
            <p className="text-xl text-gray-700 mb-8">
              This is to certify that
            </p>

            {/* User Name */}
            <h2 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-8">
              {session?.user?.name || session?.user?.email}
            </h2>

            {/* Achievement Text */}
            <p className="text-xl text-gray-700 mb-4">
              has successfully completed the course
            </p>

            {/* Course Title */}
            <h3 className="text-3xl font-bold text-gray-900 mb-8">
              "{video.title}"
            </h3>

            {/* Description */}
            <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-8">
              This certificate acknowledges the successful completion of all chapters and
              demonstrates proficiency by achieving a minimum score of 90% on all chapter quizzes.
            </p>

            {/* Date */}
            <div className="border-t-2 border-gray-300 pt-8 mt-8">
              <p className="text-gray-600 text-lg">
                Completed on{" "}
                <span className="font-semibold text-gray-900">{completionDate}</span>
              </p>
            </div>

            {/* Footer */}
            <div className="mt-12 pt-8 border-t-2 border-gray-300">
              <div className="flex justify-around items-end">
                <div>
                  <div className="w-48 border-b-2 border-gray-400 mb-2"></div>
                  <p className="text-sm text-gray-600">Instructor Signature</p>
                </div>
                <div>
                  <div className="w-48 border-b-2 border-gray-400 mb-2"></div>
                  <p className="text-sm text-gray-600">Date</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Congratulations Message - Hidden when printing */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="print:hidden mt-8 bg-white/80 backdrop-blur-sm rounded-lg shadow-xl p-8 text-center"
        >
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            🎉 Congratulations! 🎉
          </h2>
          <p className="text-lg text-gray-700 mb-6">
            You've successfully completed the course and demonstrated excellent understanding
            of the material. Keep up the great work!
          </p>
          <div className="flex justify-center gap-4">
            <button
              onClick={() => router.push("/upload")}
              className="px-6 py-3 bg-white border-2 border-blue-600 text-blue-600 font-semibold rounded-lg hover:bg-blue-50 transition-colors"
            >
              Upload Another Video
            </button>
            <button
              onClick={handlePrint}
              className="px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold rounded-lg transition-all transform hover:scale-105 shadow-lg"
            >
              Print Certificate
            </button>
          </div>
        </motion.div>
      </div>

      <style jsx global>{`
        @media print {
          body {
            background: white !important;
          }
          .print\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}