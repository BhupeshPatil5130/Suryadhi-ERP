import { Request, Response, NextFunction } from 'express';
import { authService } from './service';
import { config } from '../../config';
import { setCsrfCookie } from '../../middleware';

const isProd = config.nodeEnv === 'production';
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProd,
  sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
};

export class AuthController {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      // Set tokens in httpOnly cookies
      res.cookie('accessToken', result.accessToken, {
        ...COOKIE_OPTIONS,
        maxAge: 15 * 60 * 1000, // 15 minutes
      });

      res.cookie('refreshToken', result.refreshToken, {
        ...COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      // Set non-httpOnly CSRF cookie for client-side double-submit protection
      const csrfToken = setCsrfCookie(res);

      res.json({
        success: true,
        data: {
          user: result.user,
          csrfToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async signup(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.signup(
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      // Set tokens in httpOnly cookies
      res.cookie('accessToken', result.accessToken, {
        ...COOKIE_OPTIONS,
        maxAge: 15 * 60 * 1000, // 15 minutes
      });

      res.cookie('refreshToken', result.refreshToken, {
        ...COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      // Set non-httpOnly CSRF cookie for client-side double-submit protection
      const csrfToken = setCsrfCookie(res);

      res.status(201).json({
        success: true,
        data: {
          user: result.user,
          csrfToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken = req.cookies?.refreshToken || req.body.refreshToken;

      if (!refreshToken) {
        res.status(401).json({ error: 'Refresh token required' });
        return;
      }

      const result = await authService.refresh(refreshToken);

      // Set new tokens in cookies
      res.cookie('accessToken', result.accessToken, {
        ...COOKIE_OPTIONS,
        maxAge: 15 * 60 * 1000,
      });

      res.cookie('refreshToken', result.refreshToken, {
        ...COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      const csrfToken = setCsrfCookie(res);

      res.json({
        success: true,
        data: { csrfToken },
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken = req.cookies?.refreshToken;
      await authService.logout(refreshToken, req.user?.userId);

      // Clear cookies
      res.clearCookie('accessToken', COOKIE_OPTIONS);
      res.clearCookie('refreshToken', COOKIE_OPTIONS);
      res.clearCookie('csrfToken');
      res.clearCookie('XSRF-TOKEN');

      res.json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  }

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.getProfile(req.user!.userId);
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await authService.updateProfile(req.user!.userId, req.body);
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  async listUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await authService.listUsers(req.user?.schoolId, req.user!.role);
      res.json({ success: true, data: users });
    } catch (error) {
      next(error);
    }
  }

  async createUser(req: Request, res: Response, next: NextFunction) {
    try {
      const isSuperAdmin = req.user!.role === 'SUPER_ADMIN';
      if (!isSuperAdmin && req.body.role === 'SUPER_ADMIN') {
        res.status(403).json({ success: false, error: 'Forbidden: Only SUPER_ADMIN can create SUPER_ADMIN accounts' });
        return;
      }

      // SUPER_ADMIN may assign any school; SCHOOL_ADMIN is strictly locked to their own schoolId
      const schoolId = isSuperAdmin
        ? (req.body.schoolId || null)
        : (req.user!.schoolId || null);

      const user = await authService.createUser({
        ...req.body,
        schoolId,
      });
      res.status(201).json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  async updateUser(req: Request, res: Response, next: NextFunction) {
    try {
      const isSuperAdmin = req.user!.role === 'SUPER_ADMIN';
      if (!isSuperAdmin) {
        if (req.body.role === 'SUPER_ADMIN') {
          res.status(403).json({ success: false, error: 'Forbidden: Only SUPER_ADMIN can assign SUPER_ADMIN role' });
          return;
        }
        const existingUser = await authService.getProfile(req.params.id as string);
        if (existingUser.role === 'SUPER_ADMIN') {
          res.status(403).json({ success: false, error: 'Forbidden: Cannot modify a SUPER_ADMIN account' });
          return;
        }
        if (existingUser.school?.id !== req.user!.schoolId) {
          res.status(403).json({ success: false, error: 'Access denied: User is not in your school' });
          return;
        }
        // Force the same schoolId
        req.body.schoolId = req.user!.schoolId;
      }
      const user = await authService.updateUser(req.params.id as string, req.body);
      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  async deleteUser(req: Request, res: Response, next: NextFunction) {
    try {
      if (req.user!.role !== 'SUPER_ADMIN') {
        const existingUser = await authService.getProfile(req.params.id as string);
        if (existingUser.role === 'SUPER_ADMIN') {
          res.status(403).json({ success: false, error: 'Forbidden: Cannot delete a SUPER_ADMIN account' });
          return;
        }
        if (existingUser.school?.id !== req.user!.schoolId) {
          res.status(403).json({ success: false, error: 'Access denied: User is not in your school' });
          return;
        }
      }
      await authService.deleteUser(req.params.id as string);
      res.json({ success: true, message: 'User deactivated successfully' });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
