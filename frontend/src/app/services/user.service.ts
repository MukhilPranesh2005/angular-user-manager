import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private apiUrl = 'http://localhost:3000/api';
  private currentUserSubject = new BehaviorSubject<any>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  
  // Global simulation delay parameter (stored in ms, default 0)
  public globalDelay = 1000; 

  constructor(private http: HttpClient) {
    // Restore session on application bootstrap
    const savedUser = localStorage.getItem('app_session_user');
    if (savedUser) {
      try {
        this.currentUserSubject.next(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem('app_session_user');
      }
    }
  }

  // Returns the active user synchronously
  public get currentUserValue(): any {
    return this.currentUserSubject.value;
  }

  // Generate headers with credentials and security context required by the API
  private getHeaders(): HttpHeaders {
    const user = this.currentUserValue;
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'x-user-id': user ? user.id : '',
      'x-user-role': user ? user.role : ''
    });
  }

  // Login handler
  login(credentials: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/auth/login?delay=${this.globalDelay}`, credentials).pipe(
      tap((response: any) => {
        if (response && response.user) {
          localStorage.setItem('app_session_user', JSON.stringify(response.user));
          this.currentUserSubject.next(response.user);
        }
      })
    );
  }

  // Logout handler
  logout(): void {
    localStorage.removeItem('app_session_user');
    this.currentUserSubject.next(null);
  }

  // CRUD: Get all users (Admin only)
  getUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/users?delay=${this.globalDelay}`, {
      headers: this.getHeaders()
    });
  }

  // CRUD: Add a new user (Admin only)
  createUser(userData: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/users?delay=${this.globalDelay}`, userData, {
      headers: this.getHeaders()
    });
  }

  // CRUD: Update an existing user (Admin only)
  updateUser(id: string, userData: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/users/${id}?delay=${this.globalDelay}`, userData, {
      headers: this.getHeaders()
    });
  }

  // CRUD: Delete user (Admin only)
  deleteUser(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/users/${id}?delay=${this.globalDelay}`, {
      headers: this.getHeaders()
    });
  }
}
