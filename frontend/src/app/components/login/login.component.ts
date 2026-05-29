import { Component, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { UserService } from '../../services/user.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit {
  model: any = {
    userId: '',
    password: '',
    role: 'General User' // Default selection
  };
  
  loading = false;
  errorMessage = '';
  returnUrl = '/dashboard';

  constructor(
    private userService: UserService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    // If already logged in, redirect to dashboard
    if (this.userService.currentUserValue) {
      this.router.navigate(['/dashboard']);
    }
  }

  ngOnInit(): void {
    // Get return URL from route parameters or default to '/dashboard'
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
  }

  onSubmit(): void {
    if (!this.model.userId || !this.model.password || !this.model.role) {
      this.errorMessage = 'Please fill out all credentials';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    const loginPayload = {
      id: this.model.userId.trim(),
      password: this.model.password,
      role: this.model.role
    };

    this.userService.login(loginPayload).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate([this.returnUrl]);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.error || 'Authentication failed. Please verify credentials.';
      }
    });
  }
}
