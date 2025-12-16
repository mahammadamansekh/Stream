const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Generate tokens
const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { 
      id: user._id, 
      username: user.username,
      phoneNumber: user.phoneNumber, // ✅ CHANGED
      name: user.name,
      isAdmin: user.isAdmin,
      isSubscribed: user.isSubscribed
    },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: '1h' }
  );
  
  const refreshToken = jwt.sign(
    { id: user._id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );
  
  return { accessToken, refreshToken };
};

// Verify access token - UPDATED to fetch user from database
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access token is required'
      });
    }
    
    const token = authHeader.split(' ')[1];
    
    // Verify the token
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    
    // Fetch user from database to ensure they still exist and get full details
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found or account deleted'
      });
    }
    
    // Check if user is active (optional - if you have an isActive field)
    if (user.isActive === false) {
      return res.status(401).json({
        success: false,
        message: 'Account is deactivated'
      });
    }
    
    // Attach full user object with _id
    req.user = {
      _id: user._id,
      id: user._id, // Add both _id and id for compatibility
      username: user.username,
      phoneNumber: user.phoneNumber, // ✅ CHANGED
      name: user.name,
      isAdmin: user.isAdmin,
      isSubscribed: user.isSubscribed
    };
    
    next();
  } catch (error) {
    console.error('Token verification error:', error.message);
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Access token has expired'
      });
    }
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(403).json({
        success: false,
        message: 'Invalid access token'
      });
    }
    
    // Handle database errors
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Authentication failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Verify admin - UPDATED to use database user
const verifyAdmin = async (req, res, next) => {
  try {
    // First, ensure verifyToken ran successfully
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    // Fetch fresh user data to ensure admin status is current
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }
    
    // Check if user is admin
    if (!user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      });
    }
    
    // Update user object with fresh data
    req.user.isAdmin = user.isAdmin;
    req.user.isSubscribed = user.isSubscribed;
    
    next();
  } catch (error) {
    console.error('Admin verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Admin verification failed'
    });
  }
};

// Verify subscription - UPDATED to use database user
const verifySubscription = async (req, res, next) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    // Fetch fresh user data
    const user = await User.findById(req.user.id);
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }
    
    // Check subscription or admin status
    if (!user.isSubscribed && !user.isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Subscription required to access this content'
      });
    }
    
    // Update user object
    req.user.isSubscribed = user.isSubscribed;
    req.user.isAdmin = user.isAdmin;
    
    next();
  } catch (error) {
    console.error('Subscription verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Subscription verification failed'
    });
  }
};

// Optional: Verify token without database fetch (faster for non-critical routes)
const verifyTokenFast = (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access token is required'
    });
  }
  
  const token = authHeader.split(' ')[1];
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    req.user = decoded; // Just attach decoded token data
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Access token has expired'
      });
    }
    return res.status(403).json({
      success: false,
      message: 'Invalid access token'
    });
  }
};

// Middleware to attach user to request without verification (for optional auth)
const attachUserIfExists = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      
      const user = await User.findById(decoded.id).select('-password');
      if (user) {
        req.user = {
          _id: user._id,
          id: user._id,
          username: user.username,
          phoneNumber: user.phoneNumber, // ✅ CHANGED
          name: user.name,
          isAdmin: user.isAdmin,
          isSubscribed: user.isSubscribed
        };
      }
    }
    
    next();
  } catch (error) {
    // Token errors are ignored since auth is optional
    next();
  }
};

// Middleware to check if user owns a resource
const verifyOwnership = (Model, paramName = 'id') => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params[paramName];
      const userId = req.user.id;
      
      const resource = await Model.findById(resourceId);
      
      if (!resource) {
        return res.status(404).json({
          success: false,
          message: 'Resource not found'
        });
      }
      
      // Check if user owns the resource or is admin
      if (resource.uploadedBy.toString() !== userId.toString() && !req.user.isAdmin) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to modify this resource'
        });
      }
      
      next();
    } catch (error) {
      console.error('Ownership verification error:', error);
      res.status(500).json({
        success: false,
        message: 'Ownership verification failed'
      });
    }
  };
};

module.exports = {
  generateTokens,
  verifyToken,          // Full verification with DB fetch
  verifyTokenFast,      // Fast verification without DB fetch
  verifyAdmin,          // Admin check with DB fetch
  verifySubscription,   // Subscription check with DB fetch
  attachUserIfExists,   // Optional auth
  verifyOwnership       // Resource ownership check
};