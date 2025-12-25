import { Routes } from "@angular/router";
import { HomeComponent } from "./pages/home/home.component";
import { AuthComponent } from "./pages/auth/auth.component";
import { UploadComponent } from "./pages/upload/upload.component";
import { WatchComponent } from "./pages/watch/watch.component";
import { CertificateComponent } from "./pages/certificate/certificate.component";

export const routes: Routes = [
  { path: "", component: HomeComponent },
  { path: "auth", component: AuthComponent },
  { path: "upload", component: UploadComponent },
  { path: "watch/:id", component: WatchComponent },
  { path: "certificate/:videoId", component: CertificateComponent },
];
