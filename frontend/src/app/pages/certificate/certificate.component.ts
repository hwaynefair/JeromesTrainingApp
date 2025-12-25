import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActivatedRoute, Router } from "@angular/router";
import { ApiService } from "../../services/api.service";
import { AuthService } from "../../services/auth.service";

@Component({
  selector: "app-certificate",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./certificate.component.html",
})
export class CertificateComponent {
  video: any;
  progress: any;
  loading = true;

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    const videoId = this.route.snapshot.paramMap.get("videoId");
    if (videoId) {
      this.fetchData(videoId);
    }
  }

  fetchData(videoId: string) {
    const token = this.auth.getToken();
    if (!token) {
      this.router.navigateByUrl("/auth");
      return;
    }

    this.api.get<any>(`/api/videos/${videoId}`, token).subscribe({
      next: (video) => {
        this.video = video;
        this.api.get<any>(`/api/progress/${videoId}`, token).subscribe({
          next: (data) => {
            this.progress = data.progress;
            this.loading = false;
          },
          error: () => (this.loading = false),
        });
      },
      error: () => (this.loading = false),
    });
  }
}
