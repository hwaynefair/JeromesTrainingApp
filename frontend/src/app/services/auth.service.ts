import { Injectable } from "@angular/core";
import { BehaviorSubject, tap } from "rxjs";
import { ApiService } from "./api.service";

type AuthUser = {
  id: string;
  email: string;
  name?: string | null;
};

@Injectable({ providedIn: "root" })
export class AuthService {
  private tokenKey = "jta_token";
  private userSubject = new BehaviorSubject<AuthUser | null>(null);
  user$ = this.userSubject.asObservable();

  constructor(private api: ApiService) {
    const token = this.getToken();
    if (token) {
      this.me().subscribe({
        next: (user) => this.userSubject.next(user),
        error: () => this.clearAuth(),
      });
    }
  }

  getToken() {
    return localStorage.getItem(this.tokenKey);
  }

  setToken(token: string) {
    localStorage.setItem(this.tokenKey, token);
  }

  clearAuth() {
    localStorage.removeItem(this.tokenKey);
    this.userSubject.next(null);
  }

  register(email: string, password: string, name?: string) {
    return this.api
      .post<{ token: string; user: AuthUser }>("/api/auth/register", {
        email,
        password,
        name,
      })
      .pipe(
        tap((response) => {
          this.setToken(response.token);
          this.userSubject.next(response.user);
        })
      );
  }

  login(email: string, password: string) {
    return this.api
      .post<{ token: string; user: AuthUser }>("/api/auth/login", {
        email,
        password,
      })
      .pipe(
        tap((response) => {
          this.setToken(response.token);
          this.userSubject.next(response.user);
        })
      );
  }

  me() {
    return this.api.get<AuthUser>("/api/auth/me", this.getToken());
  }

  logout() {
    this.clearAuth();
  }
}
