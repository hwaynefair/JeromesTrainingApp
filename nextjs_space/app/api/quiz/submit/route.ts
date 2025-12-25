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

    const { chapterId, answers } = await request.json();

    if (!chapterId || !answers || !Array.isArray(answers)) {
      return NextResponse.json(
        { error: "chapterId and answers array are required" },
        { status: 400 }
      );
    }

    // Get chapter with questions
    const chapter = await prisma.chapter.findUnique({
      where: { id: chapterId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!chapter) {
      return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
    }

    // Calculate score
    let correctCount = 0;
    const totalQuestions = chapter.questions.length;

    for (let i = 0; i < Math.min(answers.length, totalQuestions); i++) {
      if (answers[i] === chapter.questions[i].correctAnswer) {
        correctCount++;
      }
    }

    const score = (correctCount / totalQuestions) * 100;
    const passed = score >= 90;

    // Save quiz attempt
    const quizAttempt = await prisma.quizAttempt.create({
      data: {
        userId: (session.user as any).id,
        chapterId,
        answers,
        score,
        passed,
      },
    });

    return NextResponse.json({
      quizAttempt,
      correctCount,
      totalQuestions,
      score,
      passed,
    });
  } catch (error) {
    console.error("Error submitting quiz:", error);
    return NextResponse.json(
      { error: "Failed to submit quiz" },
      { status: 500 }
    );
  }
}