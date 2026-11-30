import mongoose, { Schema, Document } from "mongoose";
import { BadRequestError, UnauthorizedError } from "../utils/errors";

// --- Base Member Interface ---
export interface IProjectMember {
  userId: string;
  label?: string;
  joinedAt: Date;
}

// --- Base Project Interface ---
export interface IProject {
  id: string;
  title: string;
  description: string;
  hostId: string;
  members: IProjectMember[];
  createdAt: Date;
  updatedAt: Date;
}

// --- Mongoose Document ---
export interface IProjectDocument extends Document<string> {
  _id: string;
  title: string;
  description: string;
  hostId: string;
  members: IProjectMember[];
  createdAt: Date;
  updatedAt: Date;
}

// --- OOP Project Class (Encapsulation) ---
export class Project {
  private readonly _id: string;
  private _title: string;
  private _description: string;
  private _hostId: string;
  private _members: Map<string, IProjectMember>;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  constructor(
    id: string,
    title: string,
    hostId: string,
    description: string = "",
    members: IProjectMember[] = [],
    createdAt: Date = new Date(),
    updatedAt: Date = new Date()
  ) {
    if (!title || title.trim().length === 0) {
      throw new BadRequestError("Project title cannot be empty");
    }
    if (!hostId) {
      throw new BadRequestError("Project must have a Host");
    }

    this._id = id;
    this._title = title.trim();
    this._description = description.trim();
    this._hostId = hostId;
    this._createdAt = createdAt;
    this._updatedAt = updatedAt;

    this._members = new Map();
    for (const m of members) {
      this._members.set(m.userId, { ...m });
    }

    // Ensure Host is always in members list
    if (!this._members.has(this._hostId)) {
      this._members.set(this._hostId, {
        userId: this._hostId,
        label: "Host",
        joinedAt: this._createdAt
      });
    }
  }

  // Encapsulated state getters
  public get id(): string {
    return this._id;
  }

  public get title(): string {
    return this._title;
  }

  public get description(): string {
    return this._description;
  }

  public get hostId(): string {
    return this._hostId;
  }

  public get members(): ReadonlyArray<IProjectMember> {
    return Array.from(this._members.values());
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public isHost(userId: string): boolean {
    return this._hostId === userId;
  }

  public isMember(userId: string): boolean {
    return this._members.has(userId);
  }

  public addMember(callerId: string, newUserId: string, label?: string): void {
    if (!this.isHost(callerId)) {
      throw new UnauthorizedError("Only the Host can add members to the project");
    }
    if (this._members.has(newUserId)) {
      throw new BadRequestError("User is already a member of this project");
    }

    this._members.set(newUserId, {
      userId: newUserId,
      label: label?.trim(),
      joinedAt: new Date()
    });
    this._updatedAt = new Date();
  }

  public removeMember(callerUserId: string, targetUserId: string): void {
    const isSelfLeaving = callerUserId === targetUserId;
    const isHostAction = this.isHost(callerUserId);

    if (!isSelfLeaving && !isHostAction) {
      throw new UnauthorizedError("You are not allowed to remove this member");
    }

    if (targetUserId === this._hostId) {
      throw new BadRequestError("Host must transfer ownership before leaving or being removed");
    }

    if (!this._members.has(targetUserId)) {
      throw new BadRequestError("User is not a member of this project");
    }

    this._members.delete(targetUserId);
    this._updatedAt = new Date();
  }

  public transferHost(callerId: string, newHostId: string): void {
    if (!this.isHost(callerId)) {
      throw new UnauthorizedError("Only the current Host can transfer project ownership");
    }
    if (callerId === newHostId) {
      throw new BadRequestError("You are already the Host of this project");
    }
    if (!this._members.has(newHostId)) {
      throw new BadRequestError("Ownership can only be transferred to an existing project member");
    }

    this._hostId = newHostId;
    this._updatedAt = new Date();
  }

  public setMemberResponsibility(callerUserId: string, targetUserId: string, label?: string): void {
    if (!this.isHost(callerUserId)) {
      throw new UnauthorizedError("Only the Host can assign responsibility labels");
    }
    const member = this._members.get(targetUserId);
    if (!member) {
      throw new BadRequestError("User is not a member of this project");
    }

    member.label = label?.trim();
    this._updatedAt = new Date();
  }

  public updateDetails(callerUserId: string, title?: string, description?: string): void {
    if (!this.isHost(callerUserId)) {
      throw new UnauthorizedError("Only the Host can update project details");
    }
    if (title !== undefined) {
      if (title.trim().length === 0) {
        throw new BadRequestError("Project title cannot be empty");
      }
      this._title = title.trim();
    }
    if (description !== undefined) {
      this._description = description.trim();
    }
    this._updatedAt = new Date();
  }
}

// --- Mongoose Schema & Model ---
export const MemberSubSchema = new Schema<IProjectMember>(
  {
    userId: { type: String, required: true },
    label: { type: String },
    joinedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

export const ProjectSchema = new Schema<IProjectDocument>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    hostId: { type: String, required: true, index: true },
    members: { type: [MemberSubSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  },
  { _id: false, versionKey: false }
);

export const ProjectModel = mongoose.model<IProjectDocument>("Project", ProjectSchema);

// --- Type-Safe DTOs (using Pick, Partial, Readonly) ---
export type CreateProjectDTO = Pick<IProject, "title"> & {
  description?: string;
};

export type UpdateProjectDTO = Partial<Pick<IProject, "title" | "description">>;

export interface AddMemberDTO {
  username: string;
  label?: string;
}

export interface TransferHostDTO {
  newHostId: string;
}

export interface SetMemberLabelDTO {
  label?: string;
}

export type ProjectMemberDTO = Readonly<{
  userId: string;
  username?: string;
  label?: string;
  joinedAt: Date;
}>;

export type ProjectResponseDTO = Readonly<{
  id: string;
  title: string;
  description: string;
  hostId: string;
  members: ProjectMemberDTO[];
  createdAt: Date;
  updatedAt: Date;
}>;
