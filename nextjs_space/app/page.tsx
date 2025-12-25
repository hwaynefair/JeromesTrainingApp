"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { AuthForms } from "@/components/auth-forms";
import { motion } from "framer-motion";
import { PlayCircle, GraduationCap, CheckCircle, Brain } from "lucide-react";

export default function HomePage() {
  const { data: session, status } = useSession() || {};
  const router = useRouter();
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    if (status === "authenticated" && session) {
      router.push("/upload");
    }
  }, [status, session, router]);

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
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-12 max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <div className="flex items-center justify-center gap-3 mb-6">
            <GraduationCap className="h-12 w-12 text-blue-600" />
            <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Video Learning Platform
            </h1>
          </div>
          <p className="text-xl text-gray-700 max-w-3xl mx-auto">
            Transform your instructional videos into interactive learning experiences with AI-powered chapter detection and smart quizzes
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-12 items-center mb-16">
          {/* Features */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="space-y-6"
          >
            <div className="flex items-start gap-4 bg-white/80 backdrop-blur-sm p-6 rounded-lg shadow-lg hover:shadow-xl transition-shadow">
              <div className="bg-blue-100 p-3 rounded-lg">
                <PlayCircle className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Smart Chapter Detection
                </h3>
                <p className="text-gray-600">
                  AI automatically analyzes your video content and creates logical chapter boundaries based on topic changes
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 bg-white/80 backdrop-blur-sm p-6 rounded-lg shadow-lg hover:shadow-xl transition-shadow">
              <div className="bg-purple-100 p-3 rounded-lg">
                <Brain className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Interactive Quizzes
                </h3>
                <p className="text-gray-600">
                  Test understanding with AI-generated quizzes after each chapter. Pass with 90% to continue learning
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 bg-white/80 backdrop-blur-sm p-6 rounded-lg shadow-lg hover:shadow-xl transition-shadow">
              <div className="bg-green-100 p-3 rounded-lg">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  Completion Certificates
                </h3>
                <p className="text-gray-600">
                  Earn a printable certificate when you complete all chapters and pass all quizzes
                </p>
              </div>
            </div>
          </motion.div>

          {/* Auth Forms */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            <AuthForms mode={authMode} onModeChange={setAuthMode} />
          </motion.div>
        </div>

        {/* How It Works */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-20"
        >
          <h2 className="text-3xl font-bold text-center mb-12 text-gray-900">
            How It Works
          </h2>
          <div className="grid md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-blue-600">1</span>
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-900">Upload Video</h3>
              <p className="text-gray-600 text-sm">
                Upload your instructional video (5-10 minutes)
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-purple-600">2</span>
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-900">AI Processing</h3>
              <p className="text-gray-600 text-sm">
                AI transcribes, detects chapters, and generates quizzes
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-pink-600">3</span>
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-900">Watch & Learn</h3>
              <p className="text-gray-600 text-sm">
                Video pauses at chapter ends for interactive quizzes
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-green-600">4</span>
              </div>
              <h3 className="text-lg font-semibold mb-2 text-gray-900">Get Certificate</h3>
              <p className="text-gray-600 text-sm">
                Complete all chapters and earn your certificate
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}