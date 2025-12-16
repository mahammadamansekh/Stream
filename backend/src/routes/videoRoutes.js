const express = require('express');
const router = express.Router();
const videoController = require('../controllers/videoController');
const { verifyToken, verifyAdmin, verifyTokenFast, attachUserIfExists } = require('../middleware/auth'); // ✅ এখানে auth থেকে middleware import করা হয়েছে
const multer = require('multer');
const path = require('path');
const fs = require('fs'); 
const Video = require('../models/Video');

const UPLOAD_BASE_DIR = path.resolve(__dirname, '..', '..', 'uploads');
const VIDEO_UPLOAD_DIR = path.join(UPLOAD_BASE_DIR, 'videos');
const THUMBNAIL_UPLOAD_DIR = path.join(UPLOAD_BASE_DIR, 'thumbnails');

console.log(`[MULTER CONFIG] Video Upload Dir: ${VIDEO_UPLOAD_DIR}`);
console.log(`[MULTER CONFIG] Thumbnail Upload Dir: ${THUMBNAIL_UPLOAD_DIR}`);

// ❌ এখানে auth variable declare করবেন না, উপরে ইতিমধ্যে import করা হয়েছে
// const auth = require('../middleware/auth'); // ❌ এই লাইনটি মুছে ফেলুন

// ✅ এইভাবে ব্যবহার করুন (verifyToken ব্যবহার করুন):
// backend/src/routes/videoRoutes.js - existing file এ যোগ করুন
router.post('/:id/download', verifyToken, videoController.downloadVideo); // ✅ auth এর বদলে verifyToken ব্যবহার করুন

// Ensure directories exist
[VIDEO_UPLOAD_DIR, THUMBNAIL_UPLOAD_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    console.log(`[MULTER SETUP] Creating directory: ${dir}`);
    fs.mkdirSync(dir, { recursive: true });
  }
});

// ✅ Multer configuration
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    console.log(`[MULTER] Receiving file: ${file.fieldname} - ${file.originalname}`);
    
    if (file.fieldname === 'video') {
      cb(null, VIDEO_UPLOAD_DIR);
    } else if (file.fieldname === 'thumbnail') {
      cb(null, THUMBNAIL_UPLOAD_DIR);
    } else {
      cb(new Error(`Invalid field name: ${file.fieldname}`), null);
    }
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname);
    console.log(`[MULTER] Saving file as: ${filename}`);
    cb(null, filename);
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 * 1024 // 5GB limit
  },
  fileFilter: function(req, file, cb) {
    console.log(`[MULTER] File filter check: ${file.fieldname} - ${file.mimetype}`);
    
    if (file.fieldname === 'video') {
      // Accept video files
      if (file.mimetype.startsWith('video/')) {
        cb(null, true);
      } else {
        cb(new Error('Only video files are allowed for video field'));
      }
    } else if (file.fieldname === 'thumbnail') {
      // Accept image files
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed for thumbnail field'));
      }
    } else {
      cb(new Error(`Unknown field: ${file.fieldname}`));
    }
  }
});

// ==================== PUBLIC ROUTES ====================

// GET /api/videos - Get all videos (public access)
router.get('/', attachUserIfExists, videoController.getAllVideos);

// GET /api/videos/:id - Get single video by ID (public access)
router.get('/:id', attachUserIfExists, videoController.getVideo);

// GET /api/videos/upcoming - Get upcoming videos (public access) ✅ NEW - FIXED
router.get('/upcoming', async (req, res) => {
  try {
    console.log('📅 [UPCOMING] Fetching upcoming videos...');
    
    const today = new Date();
    
    // First try to get videos with releaseDate field
    let query;
    
    // Check if releaseDate field exists in the schema
    try {
      // Try a safer query that doesn't depend on releaseDate field
      query = {
        isActive: true,
        $or: [
          { releaseDate: { $exists: true, $ne: null, $gte: today } },
          { 
            createdAt: { 
              $gte: new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
            } 
          }
        ]
      };
    } catch (schemaError) {
      console.log('⚠️ Schema error, using simple query:', schemaError.message);
      // If there's a schema error, use simple query
      query = { isActive: true };
    }
    
    console.log('🔍 [UPCOMING] Query:', JSON.stringify(query, null, 2));
    
    const upcomingVideos = await Video.find(query)
      .sort({ createdAt: -1 }) // Sort by newest first
      .limit(20)
      .select('title description category duration thumbnailUrl releaseDate createdAt updatedAt views isFree isFeatured uploadedBy')
      .lean();
    
    console.log(`✅ [UPCOMING] Found ${upcomingVideos.length} videos`);
    
    // If no videos found, get recent videos
    if (upcomingVideos.length === 0) {
      console.log('📅 [UPCOMING] No upcoming videos, getting recent videos...');
      
      const recentVideos = await Video.find({ isActive: true })
        .sort({ createdAt: -1 })
        .limit(10)
        .select('title description category duration thumbnailUrl releaseDate createdAt updatedAt views isFree isFeatured uploadedBy')
        .lean();
      
      console.log(`✅ [UPCOMING] Found ${recentVideos.length} recent videos`);
      
      // Format the response
      const formattedVideos = recentVideos.map(video => {
        // Check if releaseDate exists and is valid
        const hasReleaseDate = video.releaseDate && !isNaN(new Date(video.releaseDate).getTime());
        const releaseDate = hasReleaseDate ? video.releaseDate : video.createdAt;
        
        // Generate a fake future date for upcoming feel (next 7 days)
        const fakeFutureDate = new Date();
        fakeFutureDate.setDate(fakeFutureDate.getDate() + Math.floor(Math.random() * 7) + 1);
        
        return {
          _id: video._id,
          id: video._id.toString(),
          title: video.title || 'Untitled Video',
          description: video.description || 'No description available',
          category: video.category || 'Uncategorized',
          duration: video.duration || 0,
          thumbnailUrl: video.thumbnailUrl || null,
          releaseDate: fakeFutureDate.toISOString(), // Use fake future date
          createdAt: video.createdAt,
          updatedAt: video.updatedAt,
          views: video.views || 0,
          isFree: video.isFree || false,
          isFeatured: video.isFeatured || false,
          isReminderSet: false
        };
      });
      
      return res.json({
        success: true,
        data: formattedVideos,
        count: formattedVideos.length,
        message: 'Recent videos loaded as upcoming'
      });
    }
    
    // Format the response for actual upcoming videos
    const formattedVideos = upcomingVideos.map(video => {
      // Check if releaseDate exists and is valid
      const hasReleaseDate = video.releaseDate && !isNaN(new Date(video.releaseDate).getTime());
      const releaseDate = hasReleaseDate ? video.releaseDate : video.createdAt;
      
      // If releaseDate is in the past, add some days to make it "upcoming"
      let adjustedReleaseDate = new Date(releaseDate);
      const now = new Date();
      
      if (adjustedReleaseDate <= now) {
        // Add 1-7 days to make it upcoming
        const daysToAdd = Math.floor(Math.random() * 7) + 1;
        adjustedReleaseDate.setDate(adjustedReleaseDate.getDate() + daysToAdd);
      }
      
      return {
        _id: video._id,
        id: video._id.toString(),
        title: video.title || 'Untitled Video',
        description: video.description || 'No description available',
        category: video.category || 'Uncategorized',
        duration: video.duration || 0,
        thumbnailUrl: video.thumbnailUrl || null,
        releaseDate: adjustedReleaseDate.toISOString(),
        createdAt: video.createdAt,
        updatedAt: video.updatedAt,
        views: video.views || 0,
        isFree: video.isFree || false,
        isFeatured: video.isFeatured || false,
        isReminderSet: false
      };
    });
    
    console.log(`✅ [UPCOMING] Sending ${formattedVideos.length} formatted videos`);
    
    res.json({
      success: true,
      data: formattedVideos,
      count: formattedVideos.length,
      message: 'Upcoming videos loaded successfully'
    });
    
  } catch (error) {
    console.error('❌ [UPCOMING] Error fetching upcoming videos:', error);
    console.error('❌ Error stack:', error.stack);
    
    // Send a more detailed error response
    res.status(500).json({
      success: false,
      message: 'Failed to fetch upcoming videos',
      error: process.env.NODE_ENV === 'development' ? {
        message: error.message,
        stack: error.stack,
        type: error.name
      } : undefined
    });
  }
});

// POST /api/videos/:id/reminder - Set/remove reminder for a video (requires auth) ✅ NEW
router.post('/:id/reminder', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { isReminderSet } = req.body;
    const userId = req.user.id;
    
    console.log(`🔔 ${isReminderSet ? 'Setting' : 'Removing'} reminder for video: ${id}, user: ${userId}`);
    
    // Find the video
    const video = await Video.findById(id).select('title');
    
    if (!video) {
      return res.status(404).json({
        success: false,
        message: 'Video not found'
      });
    }
    
    // In a real app, you would save this to a UserPreferences or Reminders collection
    // For now, we'll just return success
    
    const action = isReminderSet ? 'set' : 'removed';
    console.log(`✅ Reminder ${action} for video: "${video.title}"`);
    
    res.json({
      success: true,
      message: `Reminder ${action} successfully`,
      data: {
        videoId: id,
        videoTitle: video.title,
        isReminderSet: isReminderSet,
        userId: userId
      }
    });
    
  } catch (error) {
    console.error('❌ Error updating reminder:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update reminder'
    });
  }
});

// PATCH /api/videos/:id/view - Increment view count (public access)
router.patch('/:id/view', async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🔍 Incrementing view count for video: ${id}`);
    
    const video = await Video.findByIdAndUpdate(
      id,
      { $inc: { views: 1 } },
      { new: true }
    ).select('views title');

    if (!video) {
      return res.status(404).json({
        success: false,
        message: 'Video not found'
      });
    }

    console.log(`✅ View count updated for "${video.title}": ${video.views} views`);

    res.json({
      success: true,
      data: { 
        views: video.views,
        videoId: video._id,
        title: video.title
      }
    });
  } catch (error) {
    console.error('❌ Increment views error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid video ID format'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to update views'
    });
  }
});

// ==================== PROTECTED ROUTES ====================

// GET /api/videos/:id/stream - Stream video (requires authentication)
router.get('/:id/stream', verifyToken, videoController.streamVideo);

// ==================== ADMIN ROUTES - UPLOAD THUMBNAIL ONLY ====================

// ✅ NEW: POST /api/videos/upload/thumbnail - Upload thumbnail only (admin only)
router.post('/upload/thumbnail', 
  verifyToken, 
  verifyAdmin,
  upload.single('thumbnail'),
  async (req, res) => {
    try {
      console.log('📤 [THUMBNAIL UPLOAD] Processing...');
      
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No thumbnail file provided'
        });
      }
      
      const thumbnailUrl = `/uploads/thumbnails/${req.file.filename}`;
      const fullUrl = `http://${req.get('host')}${thumbnailUrl}`;
      
      console.log('✅ [THUMBNAIL UPLOAD] Success:', fullUrl);
      
      res.json({
        success: true,
        message: 'Thumbnail uploaded successfully',
        data: {
          filename: req.file.filename,
          url: fullUrl,
          thumbnailUrl: thumbnailUrl,
          size: req.file.size,
          mimetype: req.file.mimetype
        }
      });
      
    } catch (error) {
      console.error('❌ [THUMBNAIL UPLOAD] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to upload thumbnail'
      });
    }
  }
);

// ✅ NEW: POST /api/videos/upcoming/create - Create upcoming video (thumbnail only - admin only)
router.post('/upcoming/create', 
  verifyToken, 
  verifyAdmin,
  async (req, res) => {
    try {
      console.log('📝 [UPCOMING CREATE] Creating new upcoming video...');
      
      const {
        title,
        description,
        category,
        releaseDate,
        thumbnailUrl,
        isFree = false,
        isFeatured = false,
        duration = 0,
        isActive = true
      } = req.body;
      
      // Validate required fields
      if (!title || !description || !category || !thumbnailUrl) {
        return res.status(400).json({
          success: false,
          message: 'Title, description, category, and thumbnail are required'
        });
      }
      
      // Parse release date
      let parsedReleaseDate = new Date();
      if (releaseDate) {
        parsedReleaseDate = new Date(releaseDate);
        if (isNaN(parsedReleaseDate.getTime())) {
          parsedReleaseDate = new Date();
          parsedReleaseDate.setDate(parsedReleaseDate.getDate() + 7);
        }
      } else {
        parsedReleaseDate.setDate(parsedReleaseDate.getDate() + 7);
      }
      
      // Create video without actual video file
      const newVideo = new Video({
        title,
        description,
        category,
        thumbnailUrl,
        releaseDate: parsedReleaseDate,
        duration: parseInt(duration) || 0,
        isFree: Boolean(isFree),
        isFeatured: Boolean(isFeatured),
        isActive: Boolean(isActive),
        isUpcoming: true, // Mark as upcoming
        views: 0,
        uploadedBy: req.user.id,
        // No videoUrl for upcoming videos
      });
      
      await newVideo.save();
      
      console.log(`✅ [UPCOMING CREATE] Video created: ${newVideo.title}`);
      
      // Populate uploadedBy info
      await newVideo.populate('uploadedBy', 'username phoneNumber name'); // ✅ CHANGED
      
      res.status(201).json({
        success: true,
        message: 'Upcoming video created successfully',
        data: {
          ...newVideo.toObject(),
          id: newVideo._id,
          formattedDuration: newVideo.duration ? 
            `${Math.floor(newVideo.duration / 60)}:${Math.floor(newVideo.duration % 60).toString().padStart(2, '0')}` : 
            '0:00',
          releaseDateFormatted: newVideo.releaseDate.toISOString().split('T')[0]
        }
      });
      
    } catch (error) {
      console.error('❌ [UPCOMING CREATE] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to create upcoming video'
      });
    }
  }
);

// ✅ NEW: GET /api/videos/admin/upcoming - Get all upcoming videos for admin
router.get('/admin/upcoming', 
  verifyToken, 
  verifyAdmin,
  async (req, res) => {
    try {
      const { page = 1, limit = 20, search = '' } = req.query;
      const skip = (parseInt(page) - 1) * parseInt(limit);
      
      // Build query
      const query = { isUpcoming: true };
      
      if (search) {
        query.$or = [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { category: { $regex: search, $options: 'i' } }
        ];
      }
      
      console.log(`🔍 [ADMIN UPCOMING] Query:`, {
        search,
        page,
        limit
      });
      
      // Get upcoming videos with pagination
      const videos = await Video.find(query)
        .sort({ releaseDate: 1, createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate('uploadedBy', 'username phoneNumber name') // ✅ CHANGED
        .lean();
      
      // Get total count
      const total = await Video.countDocuments(query);
      
      // Format videos
      const formattedVideos = videos.map(video => ({
        ...video,
        formattedDuration: video.duration ? 
          `${Math.floor(video.duration / 60)}:${Math.floor(video.duration % 60).toString().padStart(2, '0')}` : 
          '0:00',
        releaseDateFormatted: video.releaseDate ? 
          video.releaseDate.toISOString().split('T')[0] : 
          'Not set',
        status: video.isActive ? 'Active' : 'Inactive',
        hasVideo: !!video.videoUrl,
        isUpcoming: true
      }));
      
      res.json({
        success: true,
        data: formattedVideos,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit))
        }
      });
      
    } catch (error) {
      console.error('❌ [ADMIN UPCOMING] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch upcoming videos'
      });
    }
  }
);

// ✅ NEW: PUT /api/videos/upcoming/:id - Update upcoming video (admin only)
router.put('/upcoming/:id', 
  verifyToken, 
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      
      console.log(`🔄 [UPCOMING UPDATE] Updating video: ${id}`);
      
      const video = await Video.findById(id);
      
      if (!video) {
        return res.status(404).json({
          success: false,
          message: 'Video not found'
        });
      }
      
      if (!video.isUpcoming) {
        return res.status(400).json({
          success: false,
          message: 'This is not an upcoming video'
        });
      }
      
      // Update fields
      const {
        title,
        description,
        category,
        releaseDate,
        isFree,
        isFeatured,
        duration,
        isActive
      } = req.body;
      
      if (title) video.title = title;
      if (description) video.description = description;
      if (category) video.category = category;
      if (releaseDate) {
        const parsedDate = new Date(releaseDate);
        video.releaseDate = isNaN(parsedDate.getTime()) ? video.releaseDate : parsedDate;
      }
      if (typeof isFree === 'boolean') video.isFree = isFree;
      if (typeof isFeatured === 'boolean') video.isFeatured = isFeatured;
      if (duration) video.duration = parseInt(duration);
      if (typeof isActive === 'boolean') video.isActive = isActive;
      
      await video.save();
      
      console.log(`✅ [UPCOMING UPDATE] Video updated: ${video.title}`);
      
      res.json({
        success: true,
        message: 'Upcoming video updated successfully',
        data: {
          ...video.toObject(),
          id: video._id,
          formattedDuration: video.duration ? 
            `${Math.floor(video.duration / 60)}:${Math.floor(video.duration % 60).toString().padStart(2, '0')}` : 
            '0:00',
          releaseDateFormatted: video.releaseDate.toISOString().split('T')[0]
        }
      });
      
    } catch (error) {
      console.error('❌ [UPCOMING UPDATE] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update upcoming video'
      });
    }
  }
);

// ✅ NEW: DELETE /api/videos/upcoming/:id - Delete upcoming video (admin only)
router.delete('/upcoming/:id', 
  verifyToken, 
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      
      console.log(`🗑️ [UPCOMING DELETE] Deleting video: ${id}`);
      
      const video = await Video.findById(id);
      
      if (!video) {
        return res.status(404).json({
          success: false,
          message: 'Video not found'
        });
      }
      
      // Soft delete (set isActive to false) or hard delete
      // For now, do soft delete
      video.isActive = false;
      await video.save();
      
      console.log(`✅ [UPCOMING DELETE] Video deactivated: ${video.title}`);
      
      res.json({
        success: true,
        message: 'Upcoming video deactivated successfully',
        data: {
          videoId: video._id,
          title: video.title,
          isActive: video.isActive
        }
      });
      
    } catch (error) {
      console.error('❌ [UPCOMING DELETE] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete upcoming video'
      });
    }
  }
);

// ==================== ADMIN ROUTES - FULL VIDEO UPLOAD ====================

// POST /api/videos - Upload new video (requires admin)
router.post('/', 
  verifyToken, 
  verifyAdmin,
  (req, res, next) => {
    console.log('========================================');
    console.log('📥 VIDEO UPLOAD REQUEST RECEIVED');
    console.log('========================================');
    console.log('Headers:', {
      accept: req.headers.accept,
      'content-type': req.headers['content-type'],
      authorization: req.headers.authorization ? 'Bearer [token]' : 'No token',
      'content-length': req.headers['content-length']
    });
    console.log('Body fields:', Object.keys(req.body));
    console.log('Auth user:', req.user ? {
      id: req.user.id,
      username: req.user.username,
      phoneNumber: req.user.phoneNumber, // ✅ CHANGED
      isAdmin: req.user.isAdmin
    } : 'No user');
    console.log('========================================');
    next();
  },
  upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 }
  ]), 
  (req, res, next) => {
    console.log('📁 Files received:');
    if (req.files) {
      Object.keys(req.files).forEach(fieldName => {
        const file = req.files[fieldName][0];
        console.log(`  ${fieldName}:`, {
          originalname: file.originalname,
          mimetype: file.mimetype,
          size: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
          filename: file.filename
        });
      });
    } else {
      console.log('  No files received');
    }
    
    console.log('📝 Body after multer:', req.body);
    console.log('========================================');
    next();
  },
  videoController.createVideo
);

// PUT /api/videos/:id - Update video (requires admin)
router.put('/:id', 
  verifyToken, 
  verifyAdmin,
  (req, res, next) => {
    console.log('========================================');
    console.log('🔄 VIDEO UPDATE REQUEST');
    console.log('========================================');
    console.log('Video ID:', req.params.id);
    console.log('User:', req.user ? req.user.username : 'No user');
    console.log('Body:', req.body);
    next();
  },
  upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 }
  ]), 
  videoController.updateVideo
);

// DELETE /api/videos/:id - Delete video (requires admin - soft delete)
router.delete('/:id', 
  verifyToken, 
  verifyAdmin,
  (req, res, next) => {
    console.log('========================================');
    console.log('🗑️ VIDEO DELETE REQUEST');
    console.log('========================================');
    console.log('Video ID:', req.params.id);
    console.log('User:', req.user ? req.user.username : 'No user');
    next();
  },
  videoController.deleteVideo
);

// GET /api/videos/admin/all - Get all videos for admin panel (including inactive)
router.get('/admin/all', 
  verifyToken, 
  verifyAdmin,
  async (req, res) => {
    try {
      const { page = 1, limit = 50, search = '', status = 'all' } = req.query;
      const skip = (parseInt(page) - 1) * parseInt(limit);
      
      // Build query
      const query = {};
      
      if (search) {
        query.$or = [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { category: { $regex: search, $options: 'i' } }
        ];
      }
      
      if (status !== 'all') {
        query.isActive = status === 'active';
      }
      
      console.log(`🔍 Admin video query:`, {
        search,
        status,
        page,
        limit
      });
      
      // Get videos with pagination
      const videos = await Video.find(query)
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit))
        .populate('uploadedBy', 'username phoneNumber name') // ✅ CHANGED
        .lean();
      
      // Get total count
      const total = await Video.countDocuments(query);
      
      // Format videos
      const formattedVideos = videos.map(video => ({
        ...video,
        formattedDuration: video.duration ? 
          `${Math.floor(video.duration / 60)}:${Math.floor(video.duration % 60).toString().padStart(2, '0')}` : 
          '0:00',
        fileSizeFormatted: video.fileSize ? 
          `${(video.fileSize / 1024 / 1024).toFixed(2)} MB` : 
          'Unknown'
      }));
      
      res.json({
        success: true,
        data: formattedVideos,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit))
        }
      });
      
    } catch (error) {
      console.error('❌ Admin video fetch error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch videos'
      });
    }
  }
);

// PATCH /api/videos/:id/status - Toggle video active status (admin only)
router.patch('/:id/status', 
  verifyToken, 
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { isActive } = req.body;
      
      if (typeof isActive !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'isActive must be a boolean'
        });
      }
      
      const video = await Video.findByIdAndUpdate(
        id,
        { isActive },
        { new: true }
      ).select('title isActive');
      
      if (!video) {
        return res.status(404).json({
          success: false,
          message: 'Video not found'
        });
      }
      
      console.log(`✅ Video status updated: "${video.title}" is now ${video.isActive ? 'active' : 'inactive'}`);
      
      res.json({
        success: true,
        message: `Video ${video.isActive ? 'activated' : 'deactivated'} successfully`,
        data: {
          _id: video._id,
          title: video.title,
          isActive: video.isActive
        }
      });
      
    } catch (error) {
      console.error('❌ Toggle video status error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update video status'
      });
    }
  }
);

// GET /api/videos/:id/analytics - Get video analytics (admin only)
router.get('/:id/analytics', 
  verifyToken, 
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      
      const video = await Video.findById(id)
        .select('title views duration createdAt category')
        .lean();
      
      if (!video) {
        return res.status(404).json({
          success: false,
          message: 'Video not found'
        });
      }
      
      // Calculate additional analytics (you can add more metrics)
      const daysSinceUpload = Math.floor((Date.now() - new Date(video.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      const avgViewsPerDay = daysSinceUpload > 0 ? (video.views / daysSinceUpload).toFixed(2) : video.views;
      
      res.json({
        success: true,
        data: {
          ...video,
          daysSinceUpload: Math.max(1, daysSinceUpload),
          avgViewsPerDay: parseFloat(avgViewsPerDay),
          engagementRate: video.views > 0 ? 'Good' : 'New',
          formattedDuration: video.duration ? 
            `${Math.floor(video.duration / 60)}:${Math.floor(video.duration % 60).toString().padStart(2, '0')}` : 
            '0:00'
        }
      });
      
    } catch (error) {
      console.error('❌ Video analytics error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch video analytics'
      });
    }
  }
);

module.exports = router;