import express from 'express';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { uploadAvatar, handleUploadError } from '../middleware/upload.js';
import { getPublicFileUrl, deleteStoredFile } from '../utils/storage.js';
import { FOLLOW_POLICY } from '../utils/followHelper.js';

const router = express.Router();

// POST /api/auth/register
router.post('/register', (req, res, next) => {
  uploadAvatar.single('avatar')(req, res, (err) => {
    if (err) return handleUploadError(err, req, res, next);
    next();
  });
}, async (req, res) => {
  try {
    const { name, username, email, password } = req.body;

    if (!name || !username || !email || !password) {
      if (req.file) await deleteStoredFile(getPublicFileUrl(req.file, 'avatars'));
      return res.status(400).json({ message: 'Name, username, email, and password are required.' });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (password.length < 6) {
      if (req.file) await deleteStoredFile(getPublicFileUrl(req.file, 'avatars'));
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });

    if (existing) {
      if (req.file) await deleteStoredFile(getPublicFileUrl(req.file, 'avatars'));
      const field = existing.email === normalizedEmail ? 'Email' : 'Username';
      return res.status(409).json({ message: `${field} is already in use.` });
    }

    const avatarUrl = req.file ? getPublicFileUrl(req.file, 'avatars') : '';

    const user = await User.create({
      name: name.trim(),
      username: normalizedUsername,
      email: normalizedEmail,
      password,
      avatar: avatarUrl,
    });

    const token = signToken(user._id);
    return res.status(201).json({
      token,
      user: user.toPublicJSON(),
      followPolicy: FOLLOW_POLICY,
    });
  } catch (error) {
    if (req.file) await deleteStoredFile(getPublicFileUrl(req.file, 'avatars'));
    if (error.name === 'ValidationError') {
      const firstErr = Object.values(error.errors)[0]?.message || 'Validation error.';
      return res.status(400).json({ message: firstErr });
    }
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Email or username is already in use.' });
    }
    console.error('Register error:', error);
    return res.status(500).json({ message: 'Server error during registration.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, identifier, password } = req.body;
    const loginValue = (identifier || email || '').trim().toLowerCase();

    if (!loginValue || !password) {
      return res.status(400).json({ message: 'Email (or username) and password are required.' });
    }

    const user = await User.findOne({
      $or: [{ email: loginValue }, { username: loginValue }],
    }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    user.lastSeen = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id);
    return res.json({
      token,
      user: user.toPublicJSON(),
      followPolicy: FOLLOW_POLICY,
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Server error during sign in.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  return res.json({
    user: req.user.toPublicJSON(),
    followPolicy: FOLLOW_POLICY,
  });
});

// PUT /api/auth/password
router.put('/password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: 'New password must be different from your current password.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    // pre('save') hook hashes the new password with bcryptjs
    user.password = newPassword;
    await user.save();

    return res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ message: 'Server error while updating password.' });
  }
});

export default router;
