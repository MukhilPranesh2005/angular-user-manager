import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { UserService } from '../../services/user.service';
import { RecordService } from '../../services/record.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  currentUser: any = null;
  records: any[] = [];
  users: any[] = [];
  
  // Latency Simulator State
  delaySliderValue = 1000;
  
  // Loading indicators for visual loaders and skeleton rows
  recordsLoading = false;
  usersLoading = false;
  mutationLoading = false;

  // Modals visibility toggles (Admin only)
  showAddModal = false;
  showEditModal = false;

  // Form Models (Admin only)
  newUser: any = {
    id: '',
    password: '',
    role: 'General User',
    name: '',
    email: '',
    status: 'Active'
  };

  selectedUser: any = {
    id: '',
    role: 'General User',
    name: '',
    email: '',
    status: 'Active',
    password: '' // Optional password reset
  };

  // Feedback notifications
  toastMessage = '';
  toastType: 'success' | 'error' | 'info' = 'success';
  toastTimeout: any = null;

  constructor(
    private userService: UserService,
    private recordService: RecordService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Authenticate routing
    this.currentUser = this.userService.currentUserValue;
    if (!this.currentUser) {
      this.router.navigate(['/login']);
      return;
    }

    // Initialize delay from Service setup
    this.delaySliderValue = this.userService.globalDelay;

    // Load standard data payload on init
    this.fetchData();
  }

  // Reloads all sections
  fetchData(): void {
    this.loadRecords();
    if (this.currentUser.role === 'Admin') {
      this.loadUsers();
    }
  }

  // Update simulator latency dynamically on input change
  onDelayChange(event: any): void {
    const value = parseInt(event.target.value, 10);
    this.delaySliderValue = value;
    this.userService.globalDelay = value;
    this.showToast(`API simulated network delay set to ${value}ms`, 'info');
  }

  // Load access-level dummy records
  loadRecords(): void {
    this.recordsLoading = true;
    this.records = []; // Clear current records for visual demonstration of skeleton loaders
    
    this.recordService.getRecords().subscribe({
      next: (data) => {
        this.records = data;
        this.recordsLoading = false;
      },
      error: (err) => {
        this.showToast(err.error?.error || 'Failed to retrieve access records.', 'error');
        this.recordsLoading = false;
      }
    });
  }

  // Load User catalog (Admin Only)
  loadUsers(): void {
    if (this.currentUser.role !== 'Admin') return;
    
    this.usersLoading = true;
    this.users = []; // Clear for skeleton loader demo
    
    this.userService.getUsers().subscribe({
      next: (data) => {
        this.users = data;
        this.usersLoading = false;
      },
      error: (err) => {
        this.showToast(err.error?.error || 'Failed to retrieve database users.', 'error');
        this.usersLoading = false;
      }
    });
  }

  // CRUD: Trigger Create User (Admin Only)
  onCreateUserSubmit(): void {
    if (!this.newUser.id || !this.newUser.password || !this.newUser.name || !this.newUser.email) {
      this.showToast('Please fill out all user information fields', 'error');
      return;
    }

    this.mutationLoading = true;
    this.userService.createUser(this.newUser).subscribe({
      next: (res) => {
        this.showToast(`User ${res.user.name} created successfully!`, 'success');
        this.closeAddModal();
        this.loadUsers(); // Refresh list
        this.mutationLoading = false;
      },
      error: (err) => {
        this.showToast(err.error?.error || 'Failed to create user.', 'error');
        this.mutationLoading = false;
      }
    });
  }

  // CRUD: Open Update User modal (Admin Only)
  openEditModal(user: any): void {
    this.selectedUser = { 
      ...user, 
      password: '' // Leave blank unless updating
    };
    this.showEditModal = true;
  }

  // CRUD: Trigger Update User (Admin Only)
  onEditUserSubmit(): void {
    if (!this.selectedUser.name || !this.selectedUser.email) {
      this.showToast('Name and email are mandatory fields', 'error');
      return;
    }

    this.mutationLoading = true;
    const payload: any = {
      name: this.selectedUser.name,
      email: this.selectedUser.email,
      role: this.selectedUser.role,
      status: this.selectedUser.status
    };
    
    // Send password only if changed
    if (this.selectedUser.password) {
      payload.password = this.selectedUser.password;
    }

    this.userService.updateUser(this.selectedUser.id, payload).subscribe({
      next: () => {
        this.showToast(`User profile for ${this.selectedUser.name} updated!`, 'success');
        this.closeEditModal();
        this.loadUsers(); // Refresh list
        this.mutationLoading = false;
      },
      error: (err) => {
        this.showToast(err.error?.error || 'Failed to update user profile.', 'error');
        this.mutationLoading = false;
      }
    });
  }

  // CRUD: Trigger Delete User (Admin Only)
  onDeleteUser(id: string): void {
    if (id.toLowerCase() === this.currentUser.id.toLowerCase()) {
      this.showToast('Safety lock: You cannot delete your active admin account.', 'error');
      return;
    }

    if (confirm(`Are you absolutely sure you want to delete user "${id}" and purge their records? This cannot be undone.`)) {
      this.mutationLoading = true;
      this.userService.deleteUser(id).subscribe({
        next: (res) => {
          this.showToast(res.message || 'User successfully purged from system.', 'success');
          this.loadUsers(); // Refresh user panel
          this.loadRecords(); // Refresh logs (as target user's records were cleared too)
          this.mutationLoading = false;
        },
        error: (err) => {
          this.showToast(err.error?.error || 'Failed to purge user.', 'error');
          this.mutationLoading = false;
        }
      });
    }
  }

  // Close modals & reset states
  closeAddModal(): void {
    this.showAddModal = false;
    this.newUser = {
      id: '',
      password: '',
      role: 'General User',
      name: '',
      email: '',
      status: 'Active'
    };
  }

  closeEditModal(): void {
    this.showEditModal = false;
  }

  // Logout handler
  onLogout(): void {
    this.userService.logout();
    this.showToast('Successfully logged out. Redirecting...', 'success');
    setTimeout(() => {
      this.router.navigate(['/login']);
    }, 800);
  }

  // Dynamic Toast Alerts
  showToast(message: string, type: 'success' | 'error' | 'info' = 'success'): void {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    this.toastMessage = message;
    this.toastType = type;
    
    this.toastTimeout = setTimeout(() => {
      this.toastMessage = '';
    }, 4500);
  }
}
