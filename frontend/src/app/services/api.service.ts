import { Injectable } from "@angular/core";
import { HttpClient, HttpHeaders } from "@angular/common/http";

@Injectable({ providedIn: "root" })
export class ApiService {
  private baseUrl = "http://localhost:3000";

  constructor(private http: HttpClient) {}

  private authHeaders(token?: string | null) {
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.set("Authorization", `Bearer ${token}`);
    }
    return headers;
  }

  get<T>(path: string, token?: string | null) {
    return this.http.get<T>(`${this.baseUrl}${path}`, {
      headers: this.authHeaders(token),
    });
  }

  post<T>(path: string, body: unknown, token?: string | null) {
    return this.http.post<T>(`${this.baseUrl}${path}`, body, {
      headers: this.authHeaders(token),
    });
  }
}
