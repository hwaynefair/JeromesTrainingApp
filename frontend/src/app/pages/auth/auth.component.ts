import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { AuthService } from "../../services/auth.service";

@Component({
  selector: "app-auth",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./auth.component.html",
})
export class AuthComponent {
  loginEmail = "";
  loginPassword = "";
  signupEmail = "";
  signupPassword = "";
  signupName = "";
  errorMessage = "";

  constructor(private auth: AuthService, private router: Router, route: ActivatedRoute) {
    route.queryParams.subscribe((params) => {
      const token = params["token"];
      if (token) {
        this.auth.setToken(token);
        this.auth.me().subscribe({
          next: () => this.router.navigateByUrl("/upload"),
          error: () => this.auth.clearAuth(),
        });
      }
    });
  }

  handleLogin() {
    this.errorMessage = "";
    this.auth.login(this.loginEmail, this.loginPassword).subscribe({
      next: () => this.router.navigateByUrl("/upload"),
      error: (err) => {
        this.errorMessage = err?.error?.error || "Login failed";
      },
    });
  }

  handleSignup() {
    this.errorMessage = "";
    this.auth.register(this.signupEmail, this.signupPassword, this.signupName).subscribe({
      next: () => this.router.navigateByUrl("/upload"),
      error: (err) => {
        this.errorMessage = err?.error?.error || "Signup failed";
      },
    });
  }
}
