"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, Volume2, VolumeX, Maximize, CheckCircle, XCircle, Loader2, ArrowLeft } from "lucide-react";

interface Question {
  id: string;
  questionText: string;
  options: string[];
  correctAnswer: number;
  order: number;
}

interface Chapter {
  id: string;
  title: string;
  summary: string;
  startTime: number;
  endTime: number;
  order: number;
  questions: Question[];
}

interface Video {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  duration: number;
  chapters: Chapter[];
}

export default function WatchPage({ params }: { params: { id: string } }) {
  const { data: session, status } = useSession() || {};
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [video, setVideo] = useState<Video | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [quizPassed, setQuizPassed] = useState<{ [chapterId: string]: boolean }>({});
  
  // Video player controls
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
      return;
    }

    if (status === "authenticated") {
      fetchVideo();
    }
  }, [status, params.id]);

  const fetchVideo = async () => {
    try {
      const response = await fetch(`/api/videos/${params.id}`);
      if (!response.ok) {
        throw new Error("Failed to fetch video");
      }
      const data = await response.json();
      setVideo(data);
      setLoading(false);

      // Fetch user progress
      const progressResponse = await fetch(`/api/progress/${params.id}`);
      if (progressResponse.ok) {
        const { progress } = await progressResponse.json();
        if (progress?.currentChapterId) {
          const chapterIndex = data.chapters.findIndex(
            (ch: Chapter) => ch.id === progress.currentChapterId
          );
          if (chapterIndex >= 0) {
            setCurrentChapterIndex(chapterIndex);
          }
        }
      }
    } catch (error) {
      console.error("Error fetching video:", error);
      toast.error("Failed to load video");
      setLoading(false);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || !video) return;
    
    const time = videoRef.current.currentTime;
    setCurrentTime(time);

    // Check if we've reached the end of the current chapter
    const currentChapter = video.chapters[currentChapterIndex];
    if (currentChapter && time >= currentChapter.endTime) {
      // Pause video at chapter end
      videoRef.current.pause();
      setIsPlaying(false);
      
      // Check if quiz for this chapter has been passed
      if (!quizPassed[currentChapter.id]) {
        setShowQuiz(true);
        setQuizAnswers(new Array(currentChapter.questions.length).fill(-1));
      } else {
        // Quiz already passed, move to next chapter
        if (currentChapterIndex < video.chapters.length - 1) {
          setCurrentChapterIndex(currentChapterIndex + 1);
          // Set video time to start of next chapter
          const nextChapter = video.chapters[currentChapterIndex + 1];
          if (nextChapter && videoRef.current) {
            videoRef.current.currentTime = nextChapter.startTime;
            videoRef.current.play();
            setIsPlaying(true);
          }
        } else {
          // All chapters completed
          handleVideoComplete();
        }
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      // Start from the current chapter's start time
      if (video?.chapters[currentChapterIndex]) {
        videoRef.current.currentTime = video.chapters[currentChapterIndex].startTime;
      }
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
    }
    if (newVolume === 0) {
      setIsMuted(true);
    } else {
      setIsMuted(false);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    
    if (isMuted) {
      videoRef.current.volume = volume;
      setIsMuted(false);
    } else {
      videoRef.current.volume = 0;
      setIsMuted(true);
    }
  };

  const toggleFullscreen = () => {
    if (!videoRef.current) return;
    
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      videoRef.current.requestFullscreen();
    }
  };

  const handleQuizSubmit = async () => {
    if (!video) return;
    
    const currentChapter = video.chapters[currentChapterIndex];
    if (!currentChapter) return;

    // Check if all questions are answered
    if (quizAnswers.some(answer => answer === -1)) {
      toast.error("Please answer all questions");
      return;
    }

    setSubmittingQuiz(true);

    try {
      const response = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapterId: currentChapter.id,
          answers: quizAnswers,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit quiz");
      }

      const result = await response.json();

      if (result.passed) {
        toast.success(`Great job! You scored ${result.score.toFixed(0)}%`);
        setQuizPassed({ ...quizPassed, [currentChapter.id]: true });
        setShowQuiz(false);

        // Update progress
        await fetch("/api/progress/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoId: video.id,
            currentChapterId: currentChapter.id,
          }),
        });

        // Move to next chapter or complete video
        if (currentChapterIndex < video.chapters.length - 1) {
          setCurrentChapterIndex(currentChapterIndex + 1);
          const nextChapter = video.chapters[currentChapterIndex + 1];
          if (nextChapter && videoRef.current) {
            videoRef.current.currentTime = nextChapter.startTime;
            videoRef.current.play();
            setIsPlaying(true);
          }
        } else {
          // All chapters completed
          handleVideoComplete();
        }
      } else {
        toast.error(`You scored ${result.score.toFixed(0)}%. You need 90% to continue. Please try again.`);
        setQuizAnswers(new Array(currentChapter.questions.length).fill(-1));
      }
    } catch (error) {
      console.error("Error submitting quiz:", error);
      toast.error("Failed to submit quiz");
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const handleVideoComplete = async () => {
    if (!video) return;

    // Update progress as completed
    await fetch("/api/progress/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        videoId: video.id,
        completed: true,
      }),
    });

    toast.success("Congratulations! You've completed the course!");
    setTimeout(() => {
      router.push(`/certificate/${video.id}`);
    }, 2000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading || status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <div className="text-center">
          <Loader2 className="w-16 h-16 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading video...</p>
        </div>
      </div>
    );
  }

  if (!video) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <div className="text-center">
          <XCircle className="w-16 h-16 text-red-600 mx-auto mb-4" />
          <p className="text-gray-600">Video not found</p>
        </div>
      </div>
    );
  }

  const currentChapter = video.chapters[currentChapterIndex];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Back button */}
        <button
          onClick={() => router.push("/upload")}
          className="flex items-center gap-2 mb-6 text-gray-700 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
          Back to Upload
        </button>

        {/* Video Title */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <h1 className="text-4xl font-bold text-gray-900 mb-2">{video.title}</h1>
          {video.description && (
            <p className="text-gray-600">{video.description}</p>
          )}
          {currentChapter && (
            <div className="mt-4 flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                Chapter {currentChapter.order + 1} of {video.chapters.length}
              </span>
              <span className="text-gray-700 font-medium">{currentChapter.title}</span>
            </div>
          )}
        </motion.div>

        {/* Video Player */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="bg-black rounded-lg overflow-hidden shadow-2xl mb-8"
        >
          <div className="relative aspect-video">
            <video
              ref={videoRef}
              src={video.videoUrl}
              className="w-full h-full"
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={() => {
                setIsPlaying(false);
              }}
            />

            {/* Custom Controls */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={togglePlay}
                  className="text-white hover:text-blue-400 transition-colors"
                >
                  {isPlaying ? (
                    <Pause className="h-8 w-8" />
                  ) : (
                    <Play className="h-8 w-8" />
                  )}
                </button>

                <div className="flex-1">
                  <div className="text-white text-sm mb-1">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleMute}
                    className="text-white hover:text-blue-400 transition-colors"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-6 w-6" />
                    ) : (
                      <Volume2 className="h-6 w-6" />
                    )}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-20"
                  />
                </div>

                <button
                  onClick={toggleFullscreen}
                  className="text-white hover:text-blue-400 transition-colors"
                >
                  <Maximize className="h-6 w-6" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Quiz */}
        <AnimatePresence>
          {showQuiz && currentChapter && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              transition={{ duration: 0.5 }}
              className="bg-white/90 backdrop-blur-sm rounded-lg shadow-xl p-8"
            >
              <div className="mb-6">
                <h2 className="text-3xl font-bold text-gray-900 mb-2">
                  Chapter {currentChapter.order + 1} Quiz
                </h2>
                <p className="text-gray-600">
                  Answer all questions correctly (90% or above) to continue to the next chapter
                </p>
              </div>

              <div className="space-y-6">
                {currentChapter.questions.map((question, qIndex) => (
                  <div key={question.id} className="bg-gray-50 rounded-lg p-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      {qIndex + 1}. {question.questionText}
                    </h3>
                    <div className="space-y-3">
                      {question.options.map((option, oIndex) => (
                        <label
                          key={oIndex}
                          className="flex items-center gap-3 p-3 bg-white rounded-lg border-2 border-gray-200 cursor-pointer hover:border-blue-400 transition-colors"
                        >
                          <input
                            type="radio"
                            name={`question-${qIndex}`}
                            value={oIndex}
                            checked={quizAnswers[qIndex] === oIndex}
                            onChange={() => {
                              const newAnswers = [...quizAnswers];
                              newAnswers[qIndex] = oIndex;
                              setQuizAnswers(newAnswers);
                            }}
                            className="w-5 h-5 text-blue-600"
                          />
                          <span className="text-gray-800">{option}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={handleQuizSubmit}
                disabled={submittingQuiz || quizAnswers.some(answer => answer === -1)}
                className="mt-8 w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-4 rounded-lg transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg flex items-center justify-center gap-2"
              >
                {submittingQuiz ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-5 w-5" />
                    Submit Answers
                  </>
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Chapter Summary */}
        {!showQuiz && currentChapter?.summary && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white/80 backdrop-blur-sm rounded-lg shadow-xl p-6"
          >
            <h3 className="text-xl font-bold text-gray-900 mb-3">
              Current Chapter Summary
            </h3>
            <p className="text-gray-700">{currentChapter.summary}</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}