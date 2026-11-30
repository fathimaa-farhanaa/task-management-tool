import { Response, NextFunction } from "express";
import { IUserService } from "../services/UserService";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { UnauthorizedError } from "../utils/errors";

export class UserController {
  constructor(private readonly userService: IUserService) {}

  public getProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = this.getUserId(req);
      const profile = await this.userService.getProfile(userId);
      res.status(200).json(profile);
    } catch (err) {
      next(err);
    }
  };

  public findByUsername = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const username = req.params.username as string;
      const user = await this.userService.findByUsername(username);
      res.status(200).json(user);
    } catch (err) {
      next(err);
    }
  };

  public search = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = (req.query.q as string) || "";
      const users = await this.userService.searchUsers(query);
      res.status(200).json(users);
    } catch (err) {
      next(err);
    }
  };

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user) {
      throw new UnauthorizedError("User is not authenticated");
    }
    return req.user.id;
  }
}
