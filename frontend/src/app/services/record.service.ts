import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UserService } from './user.service';

@Injectable({
  providedIn: 'root'
})
export class RecordService {
  private apiUrl = 'http://localhost:3000/api/records';

  constructor(
    private http: HttpClient,
    private userService: UserService
  ) {}

  private getHeaders(): HttpHeaders {
    const user = this.userService.currentUserValue;
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'x-user-id': user ? user.id : '',
      'x-user-role': user ? user.role : ''
    });
  }

  getRecords(): Observable<any[]> {
    const delay = this.userService.globalDelay;
    return this.http.get<any[]>(`${this.apiUrl}?delay=${delay}`, {
      headers: this.getHeaders()
    });
  }
}
