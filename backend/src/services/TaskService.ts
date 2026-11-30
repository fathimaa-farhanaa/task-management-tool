import crypto from "crypto";
import {
  AddLabelDTO,
  AssignTaskDTO,
  ChangeTaskStatusDTO,
  CreatePersonalTaskDTO,
  CreateProjectTaskDTO,
  DashboardOverviewDTO,
  ITask,
  PersonalTask,
  ProjectTask,
  TaskResponseDTO,
  TaskStatus,
  UpdateTaskDTO
} from "../models/Task";
import { ITaskRepository } from "../repositories/TaskRepository";
import { IProjectRepository } from "../repositories/ProjectRepository";
import { BadRequestError, NotFoundError, UnauthorizedError } from "../utils/errors";

export interface ITaskService {
  createPersonalTask(ownerId: string, dto: CreatePersonalTaskDTO): Promise<TaskResponseDTO>;
  getPersonalTasks(ownerId: string): Promise<TaskResponseDTO[]>;
  createProjectTask(callerUserId: string, projectId: string, dto: CreateProjectTaskDTO): Promise<TaskResponseDTO>;
  getProjectTasks(userId: string, projectId: string): Promise<TaskResponseDTO[]>;
  updateTaskDetails(userId: string, taskId: string, dto: UpdateTaskDTO): Promise<TaskResponseDTO>;
  changeTaskStatus(userId: string, taskId: string, dto: ChangeTaskStatusDTO): Promise<TaskResponseDTO>;
  updateTaskStatus(userId: string, taskId: string, newStatus: TaskStatus): Promise<TaskResponseDTO>;
  assignProjectTask(callerUserId: string, taskId: string, dto: AssignTaskDTO): Promise<TaskResponseDTO>;
  assignTask(callerUserId: string, taskId: string, assignedToUserId: string): Promise<TaskResponseDTO>;
  unassignProjectTask(callerUserId: string, taskId: string): Promise<TaskResponseDTO>;
  unassignTask(callerUserId: string, taskId: string): Promise<TaskResponseDTO>;
  addLabel(userId: string, taskId: string, dto: AddLabelDTO): Promise<TaskResponseDTO>;
  removeLabel(userId: string, taskId: string, label: string): Promise<TaskResponseDTO>;
  deleteTask(userId: string, taskId: string): Promise<void>;
  getDashboardOverview(userId: string): Promise<DashboardOverviewDTO>;
}

export class TaskService implements ITaskService {
  constructor(
    private readonly taskRepository: ITaskRepository,
    private readonly projectRepository: IProjectRepository
  ) {}

  public async createPersonalTask(ownerId: string, dto: CreatePersonalTaskDTO): Promise<TaskResponseDTO> {
    if (!dto.title || dto.title.trim().length === 0) {
      throw new BadRequestError("Task title cannot be empty");
    }

    const taskId = crypto.randomUUID();
    const task = new PersonalTask(
      taskId,
      dto.title,
      ownerId,
      dto.description,
      "TODO",
      dto.labels || []
    );

    const taskModel: ITask = {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      labels: Array.from(task.labels),
      type: task.getTaskType(),
      ownerId: task.ownerId,
      projectId: undefined,
      assignedToUserId: null,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt
    };

    await this.taskRepository.save(taskModel);
    return taskModel;
  }

  public async getPersonalTasks(ownerId: string): Promise<TaskResponseDTO[]> {
    return this.taskRepository.findPersonalTasks(ownerId);
  }

  public async createProjectTask(
    callerUserId: string,
    projectId: string,
    dto: CreateProjectTaskDTO
  ): Promise<TaskResponseDTO> {
    if (!dto.title || dto.title.trim().length === 0) {
      throw new BadRequestError("Task title cannot be empty");
    }

    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      throw new NotFoundError("Project not found");
    }

    if (!project.isHost(callerUserId)) {
      throw new UnauthorizedError("Only the Project Host can create tasks");
    }

    let assignedUser: string | null = null;
    if (dto.assignedToUserId) {
      if (!project.isMember(dto.assignedToUserId)) {
        throw new BadRequestError("Assigned user must be a member of the project");
      }
      assignedUser = dto.assignedToUserId;
    }

    const taskId = crypto.randomUUID();
    const task = new ProjectTask(
      taskId,
      dto.title,
      projectId,
      assignedUser,
      dto.description,
      "TODO",
      dto.labels || []
    );

    const taskModel: ITask = {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      labels: Array.from(task.labels),
      type: task.getTaskType(),
      ownerId: undefined,
      projectId: task.projectId,
      assignedToUserId: task.assignedToUserId,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt
    };

    await this.taskRepository.save(taskModel);
    return taskModel;
  }

  public async getProjectTasks(userId: string, projectId: string): Promise<TaskResponseDTO[]> {
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      throw new NotFoundError("Project not found");
    }

    if (!project.isMember(userId) && !project.isHost(userId)) {
      throw new UnauthorizedError("You are not a member of this project");
    }

    return this.taskRepository.findProjectTasks(projectId);
  }

  public async updateTaskDetails(
    userId: string,
    taskId: string,
    dto: UpdateTaskDTO
  ): Promise<TaskResponseDTO> {
    const task = await this.getTask(taskId);
    await this.verifyTaskManagementPermission(userId, task);

    if (dto.title !== undefined) {
      if (dto.title.trim().length === 0) {
        throw new BadRequestError("Task title cannot be empty");
      }
      task.title = dto.title.trim();
    }
    if (dto.description !== undefined) {
      task.description = dto.description;
    }
    task.updatedAt = new Date();
    await this.taskRepository.save(task);
    return task;
  }

  public async changeTaskStatus(
    userId: string,
    taskId: string,
    dto: ChangeTaskStatusDTO
  ): Promise<TaskResponseDTO> {
    return this.updateTaskStatus(userId, taskId, dto.status);
  }

  public async updateTaskStatus(
    userId: string,
    taskId: string,
    newStatus: TaskStatus
  ): Promise<TaskResponseDTO> {
    const task = await this.getTask(taskId);

    if (task.type === "PERSONAL") {
      if (task.ownerId !== userId) {
        throw new UnauthorizedError("You do not own this personal task");
      }
    } else if (task.type === "PROJECT" && task.projectId) {
      const project = await this.projectRepository.findById(task.projectId);
      if (!project) {
        throw new NotFoundError("Associated project not found");
      }

      const isHost = project.isHost(userId);
      const isAssignee = task.assignedToUserId === userId;

      if (!isHost && !isAssignee) {
        throw new UnauthorizedError("Only the Host or assigned member can update task status");
      }
    }

    task.status = newStatus;
    task.updatedAt = new Date();

    await this.taskRepository.save(task);
    return task;
  }

  public async assignProjectTask(
    callerUserId: string,
    taskId: string,
    dto: AssignTaskDTO
  ): Promise<TaskResponseDTO> {
    return this.assignTask(callerUserId, taskId, dto.assignedToUserId);
  }

  public async assignTask(
    callerUserId: string,
    taskId: string,
    assignedToUserId: string
  ): Promise<TaskResponseDTO> {
    const task = await this.getTask(taskId);

    if (task.type !== "PROJECT" || !task.projectId) {
      throw new BadRequestError("Only project tasks can be assigned");
    }

    const project = await this.projectRepository.findById(task.projectId);
    if (!project) {
      throw new NotFoundError("Associated project not found");
    }

    if (!project.isHost(callerUserId)) {
      throw new UnauthorizedError("Only the Host can assign tasks");
    }

    if (!project.isMember(assignedToUserId)) {
      throw new BadRequestError("User is not a member of this project");
    }

    task.assignedToUserId = assignedToUserId;
    task.updatedAt = new Date();

    await this.taskRepository.save(task);
    return task;
  }

  public async unassignProjectTask(callerUserId: string, taskId: string): Promise<TaskResponseDTO> {
    return this.unassignTask(callerUserId, taskId);
  }

  public async unassignTask(callerUserId: string, taskId: string): Promise<TaskResponseDTO> {
    const task = await this.getTask(taskId);

    if (task.type !== "PROJECT" || !task.projectId) {
      throw new BadRequestError("Only project tasks can be unassigned");
    }

    const project = await this.projectRepository.findById(task.projectId);
    if (!project) {
      throw new NotFoundError("Associated project not found");
    }

    if (!project.isHost(callerUserId)) {
      throw new UnauthorizedError("Only the Host can unassign tasks");
    }

    task.assignedToUserId = null;
    task.updatedAt = new Date();

    await this.taskRepository.save(task);
    return task;
  }

  public async addLabel(userId: string, taskId: string, dto: AddLabelDTO): Promise<TaskResponseDTO> {
    const task = await this.getTask(taskId);

    await this.verifyTaskManagementPermission(userId, task);

    const cleanLabel = (dto.label || "").trim();
    if (cleanLabel && !task.labels.includes(cleanLabel)) {
      task.labels.push(cleanLabel);
      task.updatedAt = new Date();
      await this.taskRepository.save(task);
    }

    return task;
  }

  public async removeLabel(userId: string, taskId: string, label: string): Promise<TaskResponseDTO> {
    const task = await this.getTask(taskId);

    await this.verifyTaskManagementPermission(userId, task);

    task.labels = task.labels.filter((l) => l !== label.trim());
    task.updatedAt = new Date();

    await this.taskRepository.save(task);
    return task;
  }

  public async deleteTask(userId: string, taskId: string): Promise<void> {
    const task = await this.getTask(taskId);
    await this.verifyTaskManagementPermission(userId, task);
    await this.taskRepository.delete(taskId);
  }

  public async getDashboardOverview(userId: string): Promise<DashboardOverviewDTO> {
    const [personalTasks, assignedProjectTasks, userProjects] = await Promise.all([
      this.taskRepository.findPersonalTasks(userId),
      this.taskRepository.findAssignedProjectTasks(userId),
      this.projectRepository.findByUserId(userId)
    ]);

    const hostedProjectsCount = userProjects.filter((p) => p.isHost(userId)).length;
    const memberProjectsCount = userProjects.filter((p) => !p.isHost(userId)).length;

    return {
      personalTasks,
      assignedProjectTasks,
      hostedProjectsCount,
      memberProjectsCount
    };
  }

  private async getTask(taskId: string): Promise<ITask> {
    const task = await this.taskRepository.findById(taskId);
    if (!task) {
      throw new NotFoundError("Task not found");
    }
    return task;
  }

  private async verifyTaskManagementPermission(userId: string, task: ITask): Promise<void> {
    if (task.type === "PERSONAL") {
      if (task.ownerId !== userId) {
        throw new UnauthorizedError("You do not own this personal task");
      }
    } else if (task.type === "PROJECT" && task.projectId) {
      const project = await this.projectRepository.findById(task.projectId);
      if (!project || !project.isHost(userId)) {
        throw new UnauthorizedError("Only the Project Host can manage this task");
      }
    }
  }
}
