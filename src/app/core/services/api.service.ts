import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, timeout } from 'rxjs';

interface AuthResponse {
  accessToken: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5116/api';
  private readonly tokenKey = 'shopkhata_api_token';

  isAuthenticated(): boolean {
    return typeof localStorage !== 'undefined' && !!localStorage.getItem(this.tokenKey);
  }

  async login(userName: string, password: string): Promise<void> {
    const result = await this.anonymousRequest<AuthResponse>(
      this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, { userName, password }),
    );
    this.storeToken(result);
  }

  async setup(input: unknown): Promise<void> {
    const result = await this.anonymousRequest<AuthResponse>(
      this.http.post<AuthResponse>(`${this.baseUrl}/auth/setup`, input),
    );
    this.storeToken(result);
  }

  replaceToken(accessToken: string): void {
    if (!accessToken) throw new Error('The ShopKhata API did not return an access token.');
    if (typeof localStorage !== 'undefined') localStorage.setItem(this.tokenKey, accessToken);
  }

  logout(): void {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(this.tokenKey);
  }

  async getPublic<T>(path: string): Promise<T> {
    return this.anonymousRequest<T>(this.http.get<T>(`${this.baseUrl}${path}`));
  }

  private storeToken(result: AuthResponse): void {
    this.replaceToken(result.accessToken);
  }

  private async headers(): Promise<HttpHeaders> {
    const token = typeof localStorage === 'undefined' ? '' : localStorage.getItem(this.tokenKey) || '';
    if (!token) throw new Error('Sign in to continue.');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  private async anonymousRequest<T>(request: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(request.pipe(timeout({ first: 10000 })));
    } catch (error) {
      throw this.toError(error);
    }
  }

  private async authorizedRequest<T>(send: (headers: HttpHeaders) => Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(send(await this.headers()).pipe(timeout({ first: 10000 })));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) this.logout();
      throw this.toError(error);
    }
  }

  private toError(error: unknown): Error {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { detail?: string; title?: string } | null;
      return new Error(body?.detail || body?.title || error.message);
    }
    return error instanceof Error ? error : new Error('The request failed.');
  }

  async get<T>(path: string): Promise<T> {
    return this.authorizedRequest(headers => this.http.get<T>(`${this.baseUrl}${path}`, { headers }));
  }

  assetUrl(path: string): string {
    return new URL(path, this.baseUrl.replace(/\/api$/, '')).toString();
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    return this.authorizedRequest(headers => this.http.post<T>(`${this.baseUrl}${path}`, body, { headers }));
  }

  async put<T>(path: string, body: unknown): Promise<T> {
    return this.authorizedRequest(headers => this.http.put<T>(`${this.baseUrl}${path}`, body, { headers }));
  }

  async patch<T>(path: string, body: unknown): Promise<T> {
    return this.authorizedRequest(headers => this.http.patch<T>(`${this.baseUrl}${path}`, body, { headers }));
  }

  async delete<T>(path: string): Promise<T> {
    return this.authorizedRequest(headers => this.http.delete<T>(`${this.baseUrl}${path}`, { headers }));
  }
}
