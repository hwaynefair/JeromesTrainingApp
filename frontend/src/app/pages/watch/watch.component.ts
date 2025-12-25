import { Component, ElementRef, ViewChild, OnDestroy } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActivatedRoute, Router } from "@angular/router";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";
import { FormsModule } from "@angular/forms";
import { ToastService } from "../../services/toast.service";

@Component({
  selector: "app-watch",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./watch.component.html",
})
export class WatchComponent implements OnDestroy {
  @ViewChild("videoPlayer") videoPlayer?: ElementRef<HTMLVideoElement>;

  video: any;
  loading = true;
  error = "";
  currentChapterIndex = 0;
  showQuiz = false;
  answers: number[] = [];
  private pollId: number | null = null;

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private toast: ToastService
  ) {
    const id = this.route.snapshot.paramMap.get("id");
    if (id) {
      this.fetchVideo(id);
    }
  }

  fetchVideo(id: string) {
    const token = this.auth.getToken();
    if (!token) {
      this.router.navigateByUrl("/auth");
      return;
    }

    this.api.get<any>(`/api/videos/${id}`, token).subscribe({
      next: (video) => {
        this.video = video;
        this.loading = false;
        if (video?.progress?.currentChapterId) {
          const idx = video.chapters.findIndex((c: any) => c.id === video.progress.currentChapterId);
          if (idx >= 0) this.currentChapterIndex = idx;
        }
        if (!video?.processed) {
          this.startPolling(id);
        } else {
          this.stopPolling();
        }
      },
      error: () => {
        this.loading = false;
        this.error = "Failed to load video";
      },
    });
  }

  onTimeUpdate() {
    if (!this.video || !this.videoPlayer?.nativeElement || !this.video.chapters?.length) return;
    const currentChapter = this.video.chapters[this.currentChapterIndex];
    if (!currentChapter) return;

    if (this.videoPlayer.nativeElement.currentTime >= currentChapter.endTime) {
      this.videoPlayer.nativeElement.pause();
      if (!this.showQuiz) {
        this.showQuiz = true;
        this.answers = new Array(currentChapter.questions.length).fill(-1);
      }
    }
  }

  selectAnswer(questionIndex: number, optionIndex: number) {
    this.answers[questionIndex] = optionIndex;
  }

  submitQuiz() {
    const token = this.auth.getToken();
    if (!token || !this.video) return;

    const chapter = this.video.chapters[this.currentChapterIndex];
    if (!chapter) return;
    this.api
      .post<any>("/api/quiz/submit", { chapterId: chapter.id, answers: this.answers }, token)
      .subscribe({
        next: (result) => {
          if (result.passed) {
            this.showQuiz = false;
            this.toast.success(`Great job! You scored ${result.score}%`);
            this.api
              .post("/api/progress/update", { videoId: this.video.id, currentChapterId: chapter.id }, token)
              .subscribe();

            if (this.currentChapterIndex < this.video.chapters.length - 1) {
              this.currentChapterIndex += 1;
              const nextChapter = this.video.chapters[this.currentChapterIndex];
              this.videoPlayer?.nativeElement?.play();
              this.videoPlayer!.nativeElement.currentTime = nextChapter.startTime;
            } else {
              this.api
                .post("/api/progress/update", { videoId: this.video.id, completed: true }, token)
                .subscribe(() => this.router.navigateByUrl(`/certificate/${this.video.id}`));
            }
          } else {
            this.toast.error(`You scored ${result.score}%. You need 90% or higher to pass. Please try again!`);
            this.answers = new Array(chapter.questions.length).fill(-1);
          }
        },
      });
  }

  private startPolling(id: string) {
    if (this.pollId) return;
    this.pollId = window.setInterval(() => {
      const token = this.auth.getToken();
      if (!token) return;
      this.api.get<any>(`/api/videos/${id}`, token).subscribe({
        next: (video) => {
          this.video = video;
          if (video?.processed) {
            this.stopPolling();
          }
        },
      });
    }, 5000);
  }

  private stopPolling() {
    if (this.pollId) {
      clearInterval(this.pollId);
      this.pollId = null;
    }
  }

  rewatchChapter() {
    if (!this.videoPlayer?.nativeElement || !this.video) return;
    const chapter = this.video.chapters[this.currentChapterIndex];
    if (!chapter) return;

    this.showQuiz = false;
    this.answers = new Array(chapter.questions.length).fill(-1);
    this.videoPlayer.nativeElement.currentTime = chapter.startTime;
    this.videoPlayer.nativeElement.play();
  }

  ngOnDestroy() {
    this.stopPolling();
  }
}
