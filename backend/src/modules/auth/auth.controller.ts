import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../common/types/api-response.js';
import * as authService from './auth.service.js';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.registerUser(req.body);
    sendSuccess(res, result, null, 201);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.loginUser(req.body);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.rotateRefreshToken(req.body.refreshToken);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.revokeRefreshTokens(req.user!.userId, req.body?.refreshToken);
    sendSuccess(res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
}

export async function googleLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.authenticateWithGoogle(req.body);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function getProviders(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const config = await authService.getAuthProvidersConfig();
    sendSuccess(res, config);
  } catch (err) {
    next(err);
  }
}

export async function setupAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.setupInitialAdmin(req.body);
    sendSuccess(res, result, null, 201);
  } catch (err) {
    next(err);
  }
}
