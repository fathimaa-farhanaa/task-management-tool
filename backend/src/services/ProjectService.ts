import crypto from "crypto";
import { Project } from "../models/Project";
import { IProjectRepository } from "../repositories/ProjectRepository";
import { IUserRepository } from "../repositories/UserRepository";
import { ITaskRepository } from "../repositories/TaskRepository";
import {
  AddMemberDTO,
  CreateProjectDTO,
  ProjectMemberDTO,
  ProjectResponseDTO,
  SetMemberLabelDTO,
  TransferHostDTO,
  UpdateProjectDTO
} from "../models/Project";
import { NotFoundError, UnauthorizedError } from "../utils/errors";

export interface IProjectService {
  createProject(hostId: string, dto: CreateProjectDTO): Promise<ProjectResponseDTO>;
  getProjectById(userId: string, projectId: string): Promise<ProjectResponseDTO>;
  getUserProjects(userId: string): Promise<ProjectResponseDTO[]>;
  updateProject(userId: string, projectId: string, dto: UpdateProjectDTO): Promise<ProjectResponseDTO>;
  addMember(hostId: string, projectId: string, dto: AddMemberDTO): Promise<ProjectResponseDTO>;
  removeMember(callerId: string, projectId: string, targetUserId: string): Promise<ProjectResponseDTO>;
  transferOwnership(callerId: string, projectId: string, dto: TransferHostDTO): Promise<ProjectResponseDTO>;
  setResponsibilityLabel(hostId: string, projectId: string, targetUserId: string, dto: SetMemberLabelDTO): Promise<ProjectResponseDTO>;
  deleteProject(hostUserId: string, projectId: string): Promise<void>;
}

export class ProjectService implements IProjectService {
  constructor(
    private readonly projectRepository: IProjectRepository,
    private readonly userRepository: IUserRepository,
    private readonly taskRepository: ITaskRepository
  ) {}

  public async createProject(hostId: string, dto: CreateProjectDTO): Promise<ProjectResponseDTO> {
    const projectId = crypto.randomUUID();

    const project = new Project(
      projectId,
      dto.title,
      hostId,
      dto.description
    );

    await this.projectRepository.save(project);
    return await this.toDTO(project);
  }

  public async getProjectById(userId: string, projectId: string): Promise<ProjectResponseDTO> {
    const project = await this.getProject(projectId);

    if (!project.isMember(userId) && !project.isHost(userId)) {
      throw new UnauthorizedError("You are not a member of this project");
    }

    return await this.toDTO(project);
  }

  public async getUserProjects(userId: string): Promise<ProjectResponseDTO[]> {
    const projects = await this.projectRepository.findByUserId(userId);
    return await Promise.all(projects.map((p) => this.toDTO(p)));
  }

  public async updateProject(
    userId: string,
    projectId: string,
    dto: UpdateProjectDTO
  ): Promise<ProjectResponseDTO> {
    const project = await this.getProject(projectId);
    project.updateDetails(userId, dto.title, dto.description);

    await this.projectRepository.save(project);
    return await this.toDTO(project);
  }

  public async addMember(
    hostId: string,
    projectId: string,
    dto: AddMemberDTO
  ): Promise<ProjectResponseDTO> {
    const project = await this.getProject(projectId);

    const userToAdd = await this.userRepository.findByUsername(dto.username.trim().toLowerCase());
    if (!userToAdd) {
      throw new NotFoundError(`User with username '${dto.username}' not found`);
    }

    project.addMember(hostId, userToAdd.id, dto.label);
    await this.projectRepository.save(project);
    return await this.toDTO(project);
  }

  public async removeMember(
    callerId: string,
    projectId: string,
    targetUserId: string
  ): Promise<ProjectResponseDTO> {
    const project = await this.getProject(projectId);

    project.removeMember(callerId, targetUserId);
    await this.projectRepository.save(project);

    // Invariant: Unassign any tasks assigned to removed member
    await this.taskRepository.unassignAllTasksForMember(projectId, targetUserId);

    return await this.toDTO(project);
  }

  public async transferOwnership(
    callerId: string,
    projectId: string,
    dto: TransferHostDTO
  ): Promise<ProjectResponseDTO> {
    const project = await this.getProject(projectId);

    project.transferHost(callerId, dto.newHostId);
    await this.projectRepository.save(project);
    return await this.toDTO(project);
  }

  public async setResponsibilityLabel(
    hostId: string,
    projectId: string,
    targetUserId: string,
    dto: SetMemberLabelDTO
  ): Promise<ProjectResponseDTO> {
    const project = await this.getProject(projectId);

    project.setMemberResponsibility(hostId, targetUserId, dto.label);
    await this.projectRepository.save(project);
    return await this.toDTO(project);
  }

  public async deleteProject(hostUserId: string, projectId: string): Promise<void> {
    const project = await this.getProject(projectId);

    if (!project.isHost(hostUserId)) {
      throw new UnauthorizedError("Only the Host can delete the project");
    }

    await this.taskRepository.deleteByProjectId(projectId);
    await this.projectRepository.delete(projectId);
  }

  private async getProject(projectId: string): Promise<Project> {
    const project = await this.projectRepository.findById(projectId);
    if (!project) {
      throw new NotFoundError("Project not found");
    }
    return project;
  }

  // Enriches project member records with real username
  private async toDTO(project: Project): Promise<ProjectResponseDTO> {
    const memberDTOs: ProjectMemberDTO[] = await Promise.all(
      project.members.map(async (m) => {
        const u = await this.userRepository.findById(m.userId);
        return {
          userId: m.userId,
          username: u ? u.username : undefined,
          label: m.label,
          joinedAt: m.joinedAt
        };
      })
    );

    return {
      id: project.id,
      title: project.title,
      description: project.description,
      hostId: project.hostId,
      members: memberDTOs,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt
    };
  }
}
