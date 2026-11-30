import { Router } from "express";
import { IUserRepository, UserRepository } from "./repositories/UserRepository";
import { IProjectRepository, ProjectRepository } from "./repositories/ProjectRepository";
import { ITaskRepository, TaskRepository } from "./repositories/TaskRepository";
import { IPasswordHasher, BcryptPasswordHasher, ITokenService, JwtTokenService } from "./utils/security";
import { IAuthService, AuthService } from "./services/AuthService";
import { IUserService, UserService } from "./services/UserService";
import { IProjectService, ProjectService } from "./services/ProjectService";
import { ITaskService, TaskService } from "./services/TaskService";
import { AuthController } from "./controllers/AuthController";
import { UserController } from "./controllers/UserController";
import { ProjectController } from "./controllers/ProjectController";
import { TaskController } from "./controllers/TaskController";
import { createAuthMiddleware } from "./middlewares/auth.middleware";
import { createApiRouter } from "./routes";

/**
 * Dependency Injection Container
 * Wires together repositories, security services, business logic services,
 * middlewares, and controllers following the Dependency Inversion Principle (DIP).
 */
export class DependencyContainer {
  // Repositories (Data Access Layer)
  public readonly userRepository: IUserRepository = new UserRepository();
  public readonly projectRepository: IProjectRepository = new ProjectRepository();
  public readonly taskRepository: ITaskRepository = new TaskRepository();

  // Security Services (Utils)
  public readonly passwordHasher: IPasswordHasher = new BcryptPasswordHasher();
  public readonly tokenService: ITokenService = new JwtTokenService();

  // Services (Business Logic Layer)
  public readonly authService: IAuthService = new AuthService(
    this.userRepository,
    this.passwordHasher,
    this.tokenService
  );

  public readonly userService: IUserService = new UserService(this.userRepository);

  public readonly projectService: IProjectService = new ProjectService(
    this.projectRepository,
    this.userRepository,
    this.taskRepository
  );

  public readonly taskService: ITaskService = new TaskService(
    this.taskRepository,
    this.projectRepository
  );

  // Controllers (Presentation Layer)
  public readonly authController = new AuthController(this.authService);
  public readonly userController = new UserController(this.userService);
  public readonly projectController = new ProjectController(this.projectService);
  public readonly taskController = new TaskController(this.taskService);

  // Middleware
  public readonly authMiddleware = createAuthMiddleware(this.tokenService);

  public createRouter(): Router {
    return createApiRouter({
      authController: this.authController,
      userController: this.userController,
      projectController: this.projectController,
      taskController: this.taskController,
      authMiddleware: this.authMiddleware
    });
  }
}

export const container = new DependencyContainer();
