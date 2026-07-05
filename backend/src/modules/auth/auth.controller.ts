import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../../config/prisma';
import { asyncHandler, AppError } from '../../middleware/error.handler';

const generateTokens = (userId: string, email: string, role: string, profileId: string) => {
  const accessToken = jwt.sign(
    { userId, email, role, profileId },
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' } as jwt.SignOptions
  );

  const refreshToken = jwt.sign(
    { userId, tokenId: uuidv4() },
    process.env.REFRESH_TOKEN_SECRET!,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' } as jwt.SignOptions
  );

  return { accessToken, refreshToken };
};

const storeRefreshToken = async (userId: string, token: string) => {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  await prisma.refreshToken.create({ data: { userId, token, expiresAt } });
};

// POST /api/auth/register (Customer self-registration)
export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) throw new AppError('Name, email and password are required', 400);
  if (password.length < 8) throw new AppError('Password must be at least 8 characters', 400);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError('Email already registered', 409);

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role: 'CUSTOMER',
      customer: {
        create: { name, phone },
      },
    },
    include: { customer: true },
  });

  const { accessToken, refreshToken } = generateTokens(user.id, user.email, user.role, user.customer!.id);
  await storeRefreshToken(user.id, refreshToken);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: {
      accessToken,
      user: { id: user.customer!.id, name: user.customer!.name, email: user.email, role: user.role },
    },
  });
});

// POST /api/auth/login
export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password, portal } = req.body; // portal: 'admin' | 'rider' | 'customer'

  if (!email || !password) throw new AppError('Email and password are required', 400);

  const user = await prisma.user.findUnique({
    where: { email },
    include: { admin: true, customer: true, rider: true },
  });

  if (!user || !user.isActive) throw new AppError('Invalid credentials', 401);

  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) throw new AppError('Invalid credentials', 401);

  // Portal-role validation
  const portalRoleMap: Record<string, string> = {
    admin: 'ADMIN',
    rider: 'RIDER',
    customer: 'CUSTOMER',
  };

  if (portal && portalRoleMap[portal] && user.role !== portalRoleMap[portal]) {
    throw new AppError('Access denied for this portal', 403);
  }

  const profile = user.admin || user.customer || user.rider;
  const profileId = profile?.id || '';

  const { accessToken, refreshToken } = generateTokens(user.id, user.email, user.role, profileId);
  await storeRefreshToken(user.id, refreshToken);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  const profileData = user.admin
    ? { id: user.admin.id, name: user.admin.name }
    : user.customer
    ? { id: user.customer.id, name: user.customer.name }
    : user.rider
    ? { id: user.rider.id, name: user.rider.name }
    : {};

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      accessToken,
      user: { ...profileData, email: user.email, role: user.role },
    },
  });
});

// POST /api/auth/refresh
export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies.refreshToken || req.body.refreshToken;
  if (!token) throw new AppError('Refresh token required', 401);

  const stored = await prisma.refreshToken.findUnique({ where: { token }, include: { user: { include: { admin: true, customer: true, rider: true } } } });
  if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = stored.user;
  const profile = user.admin || user.customer || user.rider;
  const { accessToken, refreshToken: newRefreshToken } = generateTokens(user.id, user.email, user.role, profile?.id || '');

  // Rotate refresh token
  await prisma.refreshToken.update({ where: { id: stored.id }, data: { isRevoked: true } });
  await storeRefreshToken(user.id, newRefreshToken);

  res.cookie('refreshToken', newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.json({ success: true, data: { accessToken } });
});

// POST /api/auth/logout
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies.refreshToken || req.body.refreshToken;
  if (token) {
    await prisma.refreshToken.updateMany({ where: { token }, data: { isRevoked: true } });
  }
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out successfully' });
});

// POST /api/auth/logout-all
export const logoutAll = asyncHandler(async (req: any, res: Response) => {
  await prisma.refreshToken.updateMany({
    where: { userId: req.user.userId },
    data: { isRevoked: true },
  });
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out from all devices' });
});

// GET /api/auth/me - Verify token and return current user
export const getMe = asyncHandler(async (req: any, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    include: { admin: true, customer: true, rider: true },
  });
  if (!user || !user.isActive) throw new AppError('User not found', 401);

  const profile = user.admin || user.customer || user.rider;
  res.json({
    success: true,
    data: {
      user: {
        id: profile?.id || '',
        name: (profile as any)?.name || '',
        email: user.email,
        role: user.role,
      },
    },
  });
});
