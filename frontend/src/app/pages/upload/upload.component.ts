import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { AuthService } from "../../services/auth.service";
import { ApiService } from "../../services/api.service";

@Component({
  selector: "app-upload",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./upload.component.html",
})
export class UploadComponent {
  file: File | null = null;
  title = "";
  description = "";
  uploading = false;
  progress = 0;
  status = "";

  constructor(private auth: AuthService, private api: ApiService, private router: Router) {}

  onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const selected = input.files?.[0] || null;
    if (selected) {
      this.file = selected;
      if (!this.title) {
        this.title = selected.name.replace(/\.[^/.]+$/, "");
      }
    }
  }

  async handleUpload() {
    if (!this.file || !this.title) return;
    const token = this.auth.getToken();
    if (!token) {
      this.router.navigateByUrl("/auth");
      return;
    }

    this.uploading = true;
    this.progress = 0;
    this.status = "Starting upload...";

    try {
      const initiate = await firstValueFrom(
        this.api.post<{ uploadId: string; key: string }>(
          "/api/upload/multipart/initiate",
          { fileName: this.file.name, isPublic: true },
          token
        )
      );

      if (!initiate) throw new Error("Failed to initiate upload");

      const chunkSize = 100 * 1024 * 1024;
      const totalParts = Math.ceil(this.file.size / chunkSize);
      const parts: { ETag: string; PartNumber: number }[] = [];

      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        const start = (partNumber - 1) * chunkSize;
        const end = Math.min(start + chunkSize, this.file.size);
        const chunk = this.file.slice(start, end);

        const part = await firstValueFrom(
          this.api.post<{ presignedUrl: string }>(
            "/api/upload/multipart/part",
            { key: initiate.key, uploadId: initiate.uploadId, partNumber },
            token
          )
        );

        if (!part) throw new Error("Failed to get upload URL");

        const uploadResponse = await fetch(part.presignedUrl, {
          method: "PUT",
          body: chunk,
        });

        if (!uploadResponse.ok) {
          throw new Error("Failed to upload part");
        }

        const etag = uploadResponse.headers.get("ETag");
        if (!etag) {
          throw new Error("Missing ETag");
        }

        parts.push({ ETag: etag, PartNumber: partNumber });
        this.progress = Math.round((partNumber / totalParts) * 100);
      }

      await firstValueFrom(
        this.api.post(
          "/api/upload/multipart/complete",
          { key: initiate.key, uploadId: initiate.uploadId, parts },
          token
        )
      );

      this.status = "Saving metadata...";

      const createResponse = await firstValueFrom(
        this.api.post<{ video: { id: string } }>(
          "/api/videos/create",
          {
            title: this.title,
            description: this.description,
            cloudStoragePath: initiate.key,
            isPublic: true,
          },
          token
        )
      );

      if (!createResponse) throw new Error("Failed to create video");

      this.status = "Queued for processing...";

      await firstValueFrom(
        this.api.post("/api/videos/process", { videoId: createResponse.video.id }, token)
      );

      this.router.navigateByUrl(`/watch/${createResponse.video.id}`);
    } catch (error) {
      console.error(error);
      this.status = "Upload failed";
    } finally {
      this.uploading = false;
    }
  }
}
