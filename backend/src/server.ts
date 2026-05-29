import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = 3000;
const DB_PATH = path.join(__dirname, 'db.json');

app.use(cors());
app.use(express.json());

// Helper functions to read/write the JSON DB
function readDb() {
  try {
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading DB file:', error);
    return { users: [], records: [] };
  }
}

function writeDb(data: any) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (error) {
    console.error('Error writing DB file:', error);
  }
}

// Latency Simulation Middleware
// Checks for "delay" query parameter across any endpoint to showcase asynchronous UI loading states
const delayMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const delayParam = req.query.delay || req.body.delay;
  const delayMs = parseInt(delayParam as string, 10);
  
  if (delayMs && delayMs > 0) {
    const duration = Math.min(delayMs, 10000); // Cap simulation at 10 seconds max
    console.log(`[LATENCY SIMULATOR] Suspending request for ${duration}ms: ${req.method} ${req.url}`);
    await new Promise((resolve) => setTimeout(resolve, duration));
  }
  next();
};

app.use(delayMiddleware);

// Friendly root endpoint to display server status
app.get('/', (req: Request, res: Response) => {
  res.json({
    status: 'online',
    system: 'Helix Core Security Services',
    message: 'API server is active and running successfully.',
    availableEndpoints: [
      'POST /api/auth/login',
      'GET /api/records',
      'GET/POST/PUT/DELETE /api/users'
    ]
  });
});

// Authentication Endpoint
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { id, password, role } = req.body;

  if (!id || !password || !role) {
    return res.status(400).json({ error: 'User ID, password, and role are required' });
  }

  const db = readDb();
  const user = db.users.find(
    (u: any) => 
      u.id.toLowerCase() === id.toLowerCase() && 
      u.password === password && 
      u.role === role
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid User ID, password, or role match' });
  }

  if (user.status !== 'Active') {
    return res.status(403).json({ error: 'This user account is currently inactive. Contact Admin.' });
  }

  // Omit password from output payload
  const { password: _, ...safeUser } = user;
  return res.json({
    message: 'Login successful',
    user: safeUser
  });
});

// Records Endpoint (Filtered by User Access Level)
app.get('/api/records', (req: Request, res: Response) => {
  const userId = req.headers['x-user-id'] as string;
  const userRole = req.headers['x-user-role'] as string;

  if (!userId || !userRole) {
    return res.status(400).json({ error: 'Security context headers (x-user-id, x-user-role) are required' });
  }

  const db = readDb();
  
  if (userRole === 'Admin') {
    // Admin receives all records, including restricted/confidential files
    return res.json(db.records);
  } else {
    // General Users only receive records assigned to them that are NOT marked confidential
    const filtered = db.records.filter(
      (r: any) => r.userId === userId && !r.confidential
    );
    return res.json(filtered);
  }
});

// Admin-Only Middleware
const adminAuth = (req: Request, res: Response, next: NextFunction) => {
  const userRole = req.headers['x-user-role'] as string;
  if (userRole !== 'Admin') {
    return res.status(403).json({ error: 'Access Denied: Admins only' });
  }
  next();
};

// CRUD: Retrieve all users (Admin only)
app.get('/api/users', adminAuth, (req: Request, res: Response) => {
  const db = readDb();
  // Return users with passwords omitted for display purposes
  const cleanUsers = db.users.map(({ password, ...u }: any) => u);
  res.json(cleanUsers);
});

// CRUD: Create new user (Admin only)
app.post('/api/users', adminAuth, (req: Request, res: Response) => {
  const { id, password, role, name, email, status } = req.body;

  if (!id || !password || !role || !name || !email || !status) {
    return res.status(400).json({ error: 'All fields (id, password, role, name, email, status) are required' });
  }

  const db = readDb();
  const exists = db.users.some((u: any) => u.id.toLowerCase() === id.toLowerCase());

  if (exists) {
    return res.status(409).json({ error: 'User with this ID already exists' });
  }

  const newUser = { id, password, role, name, email, status };
  db.users.push(newUser);
  writeDb(db);

  const { password: _, ...safeUser } = newUser;
  res.status(201).json({
    message: 'User created successfully',
    user: safeUser
  });
});

// CRUD: Update existing user (Admin only)
app.put('/api/users/:id', adminAuth, (req: Request, res: Response) => {
  const targetId = req.params.id;
  const { password, role, name, email, status } = req.body;

  const db = readDb();
  const index = db.users.findIndex((u: any) => u.id.toLowerCase() === targetId.toLowerCase());

  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }

  const existingUser = db.users[index];
  
  // Update fields if provided
  if (password) existingUser.password = password;
  if (role) existingUser.role = role;
  if (name) existingUser.name = name;
  if (email) existingUser.email = email;
  if (status) existingUser.status = status;

  db.users[index] = existingUser;
  writeDb(db);

  const { password: _, ...safeUser } = existingUser;
  res.json({
    message: 'User updated successfully',
    user: safeUser
  });
});

// CRUD: Delete user (Admin only)
app.delete('/api/users/:id', adminAuth, (req: Request, res: Response) => {
  const targetId = req.params.id;

  const db = readDb();
  const exists = db.users.some((u: any) => u.id.toLowerCase() === targetId.toLowerCase());

  if (!exists) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Prevent admin from deleting themselves to avoid locked-out state
  const currentUserId = req.headers['x-user-id'] as string;
  if (targetId.toLowerCase() === currentUserId.toLowerCase()) {
    return res.status(400).json({ error: 'Self-deletion is prohibited' });
  }

  db.users = db.users.filter((u: any) => u.id.toLowerCase() !== targetId.toLowerCase());
  
  // Also clean up records tied to this user, if general user
  db.records = db.records.filter((r: any) => r.userId.toLowerCase() !== targetId.toLowerCase());

  writeDb(db);
  res.json({ message: 'User and their associated records successfully deleted' });
});

app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`[SERVER ACTIVE] Express running at http://localhost:${PORT}`);
  console.log(`[STORAGE DIRECTORY] ${DB_PATH}`);
  console.log(`=================================================`);
});
