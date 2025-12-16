const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const multer = require('multer'); // ✅ IMPORT MULTER HERE

dotenv.config();

const app = express();

const { connectDB } = require('./src/config/database');

const authRoutes = require('./src/routes/authRoutes');
const videoRoutes = require('./src/routes/videoRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const subscriptionRoutes = require('./src/routes/subscriptionRoutes');
const posterRoutes = require('./src/routes/posterRoutes'); // ✅ NEW
const downloadRoutes = require('./src/routes/downloadRoutes');

app.use('/api/downloads', downloadRoutes);

// ✅ FIXED CORS - Allow all origins in development
app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // Allow all origins in development
    if (process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    
    // In production, check specific origins
    const allowedOrigins = ['http://localhost:8081', 'exp://localhost:8081'];
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Create uploads directory
const uploadsDir = path.join(__dirname, 'uploads');
const videosDir = path.join(uploadsDir, 'videos');
const thumbnailsDir = path.join(uploadsDir, 'thumbnails');
const postersDir = path.join(uploadsDir, 'posters'); // ✅ NEW

[uploadsDir, videosDir, thumbnailsDir, postersDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`✅ Created directory: ${dir}`);
  }
});

app.use('/uploads', express.static(uploadsDir));

// Welcome route
app.get('/', (req, res) => {
  res.json({ 
    success: true,
    message: '🎬 Video Streaming API is Running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: '/api/auth',
      videos: '/api/videos',
      posters: '/api/posters', // ✅ NEW
      admin: '/api/admin',
      subscribe: '/api/subscribe'
    },
    docs: 'Coming soon...',
    uploads: `http://${req.get('host')}/uploads`
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: '✅ Healthy',
    serverTime: new Date().toISOString(),
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/posters', posterRoutes); // ✅ NEW
app.use('/api/admin', adminRoutes);
app.use('/api/subscribe', subscriptionRoutes);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    success: false,
    error: 'Route not found',
    path: req.originalUrl,
    method: req.method,
    availableRoutes: {
      auth: [
        'POST /api/auth/register',
        'POST /api/auth/login',
        'GET /api/auth/profile',
        'POST /api/auth/logout',
        'POST /api/auth/refresh-token'
      ],
      videos: [
        'GET /api/videos - Get all videos',
        'GET /api/videos/upcoming - Get upcoming videos',
        'GET /api/videos/:id - Get video by ID',
        'GET /api/videos/:id/stream - Stream video (auth required)',
        'PATCH /api/videos/:id/view - Increment view count',
        'POST /api/videos/:id/reminder - Set/remove reminder (auth required)',
        'POST /api/videos - Upload video (admin only)',
        'PUT /api/videos/:id - Update video (admin only)',
        'DELETE /api/videos/:id - Delete video (admin only)',
        'GET /api/videos/admin/all - Get all videos for admin',
        'PATCH /api/videos/:id/status - Toggle video status (admin only)',
        'GET /api/videos/:id/analytics - Get video analytics (admin only)'
      ],
      posters: [ // ✅ NEW
        'GET /api/posters/upcoming - Get upcoming posters',
        'GET /api/posters/:id - Get poster by ID',
        'POST /api/posters/:id/reminder - Set reminder (auth required)',
        'POST /api/posters/upload - Upload poster (admin only)',
        'POST /api/posters/create - Create poster entry (admin only)',
        'GET /api/posters/admin/all - Get all posters for admin',
        'PUT /api/posters/:id - Update poster (admin only)',
        'DELETE /api/posters/:id - Delete poster (admin only)'
      ],
      admin: [
        'GET /api/admin/stats - Get admin statistics',
        'GET /api/admin/users - Get all users'
      ],
      subscription: [
        'GET /api/subscribe/status - Check subscription status',
        'POST /api/subscribe - Subscribe to plan',
        'POST /api/subscribe/cancel - Cancel subscription'
      ]
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err.message);
  console.error('Stack:', err.stack);
  
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: 'File size too large',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
  
  // Handle multer errors
  if (err instanceof multer.MulterError) { // ✅ NOW multer IS DEFINED
    return res.status(400).json({
      success: false,
      message: 'File upload error',
      error: err.message
    });
  }
  
  res.status(500).json({ 
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Start server
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log('\n========================================');
    console.log('🎬 VIDEO STREAMING BACKEND STARTED');
    console.log('========================================');
    console.log(`🚀 Server: http://localhost:${PORT}`);
    console.log(`🚀 Network: http://0.0.0.0:${PORT}`);
    console.log(`🔐 Auth API: http://localhost:${PORT}/api/auth`);
    console.log(`🎥 Videos API: http://localhost:${PORT}/api/videos`);
    console.log(`🖼️ Posters API: http://localhost:${PORT}/api/posters`); // ✅ NEW
    console.log(`👑 Admin API: http://localhost:${PORT}/api/admin`);
    console.log(`💰 Subscribe API: http://localhost:${PORT}/api/subscribe`);
    console.log(`🏥 Health: http://localhost:${PORT}/health`);
    console.log(`📁 Uploads: http://localhost:${PORT}/uploads`);
    console.log('========================================');
    console.log('📱 For mobile access, use your computer\'s IP address');
    console.log('   Example: http://192.168.1.9:5000');
    console.log('========================================\n');
    
    createDefaultAdmin();
  });
}).catch((error) => {
  console.error('❌ Failed to start server:', error.message);
  process.exit(1);
});

// Create default admin user
async function createDefaultAdmin() {
  try {
    const User = require('./src/models/User');
    
    const adminExists = await User.findOne({ phoneNumber: '0123456789' });
    
    if (!adminExists) {
      const adminUser = new User({
        username: 'admin',
        name: 'Admin User',
        phoneNumber: '0123456789', // ✅ CHANGED FROM EMAIL TO PHONENUMBER
        password: 'admin123',
        isAdmin: true,
        isSubscribed: true,
        subscriptionExpires: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      });
      
      await adminUser.save();
      console.log('✅ Default admin user created');
      console.log('📱 Phone Number: 0123456789'); // ✅ CHANGED FROM EMAIL
      console.log('🔑 Password: admin123');
      console.log('========================================\n');
    }
  } catch (error) {
    console.error('❌ Error creating default admin:', error.message);
  }
}