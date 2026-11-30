import { Request, Response, NextFunction } from "express";
import { ITokenService } from "../utils/security";
import { UnauthorizedError } from "../utils/errors";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
  };
}

export class AuthMiddleware {
  constructor(private readonly tokenService: ITokenService) {}

  public handle = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(new UnauthorizedError("Authentication token is missing"));
    }

    const token = authHeader.substring(7);
    try {
      const payload = this.tokenService.verifyToken(token);
      req.user = payload;
      next();
    } catch (err) {
      next(new UnauthorizedError("Invalid or expired authentication token"));
    }
  };
}

export function createAuthMiddleware(tokenService: ITokenService) {
  const middleware = new AuthMiddleware(tokenService);
  return middleware.handle;
}
