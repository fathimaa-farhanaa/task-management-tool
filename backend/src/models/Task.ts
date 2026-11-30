import mongoose, { Schema, Document } from "mongoose";

export type TaskStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";
export type TaskType = "PERSONAL" | "PROJECT";

// --- Base Interface ---
export interface ITask {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  labels: string[];
  type: TaskType;
  ownerId?: string;
  projectId?: string;
  assignedToUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// --- Mongoose Document ---
export interface ITaskDocument extends Document<string> {
  _id: string;
  title: string;
  description: string;
  status: TaskStatus;
  labels: string[];
  type: TaskType;
  ownerId?: string;
  projectId?: string;
  assignedToUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// --- OOP Hierarchy (Inheritance & Polymorphism) ---
export abstract class BaseTask {
  private readonly _id: string;
  private _title: string;
  private _description: string;
  private _status: TaskStatus;
  private _labels: string[];
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  constructor(
    id: string,
    title: string,
    description: string = "",
    status: TaskStatus = "TODO",
    labels: string[] = [],
    createdAt: Date = new Date(),
    updatedAt: Date = new Date()
  ) {
    this._id = id;
    this._title = title.trim();
    this._description = description.trim();
    this._status = status;
    this._labels = labels;
    this._createdAt = createdAt;
    this._updatedAt = updatedAt;
  }

  // Encapsulated state exposure
  public get id(): string {
    return this._id;
  }

  public get title(): string {
    return this._title;
  }

  public get description(): string {
    return this._description;
  }

  public get status(): TaskStatus {
    return this._status;
  }

  public get labels(): ReadonlyArray<string> {
    return this._labels;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public setStatus(newStatus: TaskStatus): void {
    this._status = newStatus;
    this._updatedAt = new Date();
  }

  public updateContent(title?: string, description?: string): void {
    if (title !== undefined && title.trim().length > 0) {
      this._title = title.trim();
    }
    if (description !== undefined) {
      this._description = description.trim();
    }
    this._updatedAt = new Date();
  }

  public addLabel(label: string): void {
    const trimmed = label.trim();
    if (trimmed && !this._labels.includes(trimmed)) {
      this._labels.push(trimmed);
      this._updatedAt = new Date();
    }
  }

  public removeLabel(label: string): void {
    this._labels = this._labels.filter((l) => l !== label.trim());
    this._updatedAt = new Date();
  }

  // Polymorphic contracts
  public abstract getTaskType(): TaskType;
  public abstract canBeManagedBy(userId: string, isHost?: boolean): boolean;
}

export class PersonalTask extends BaseTask {
  private readonly _ownerId: string;

  constructor(
    id: string,
    title: string,
    ownerId: string,
    description?: string,
    status?: TaskStatus,
    labels?: string[],
    createdAt?: Date,
    updatedAt?: Date
  ) {
    super(id, title, description, status, labels, createdAt, updatedAt);
    this._ownerId = ownerId;
  }

  public get ownerId(): string {
    return this._ownerId;
  }

  public getTaskType(): TaskType {
    return "PERSONAL";
  }

  public canBeManagedBy(userId: string): boolean {
    return this._ownerId === userId;
  }
}

export class ProjectTask extends BaseTask {
  private readonly _projectId: string;
  private _assignedToUserId: string | null;

  constructor(
    id: string,
    title: string,
    projectId: string,
    assignedToUserId: string | null = null,
    description?: string,
    status?: TaskStatus,
    labels?: string[],
    createdAt?: Date,
    updatedAt?: Date
  ) {
    super(id, title, description, status, labels, createdAt, updatedAt);
    this._projectId = projectId;
    this._assignedToUserId = assignedToUserId;
  }

  public get projectId(): string {
    return this._projectId;
  }

  public get assignedToUserId(): string | null {
    return this._assignedToUserId;
  }

  public assignTo(userId: string | null): void {
    this._assignedToUserId = userId;
  }

  public getTaskType(): TaskType {
    return "PROJECT";
  }

  public canBeManagedBy(userId: string, isHost: boolean = false): boolean {
    return isHost || this._assignedToUserId === userId;
  }
}

// --- Mongoose Schema & Model ---
export const TaskSchema = new Schema<ITaskDocument>(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    status: {
      type: String,
      enum: ["TODO", "IN_PROGRESS", "COMPLETED"],
      default: "TODO"
    },
    labels: { type: [String], default: [] },
    type: { type: String, enum: ["PERSONAL", "PROJECT"], required: true },
    ownerId: { type: String, default: null },
    projectId: { type: String, default: null },
    assignedToUserId: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
  },
  { _id: false, versionKey: false }
);

export const TaskModel = mongoose.model<ITaskDocument>("Task", TaskSchema);

// --- Type-Safe DTOs (using Pick, Partial, Readonly) ---
export type CreatePersonalTaskDTO = Pick<ITask, "title"> & {
  description?: string;
  labels?: string[];
};

export type CreateProjectTaskDTO = Pick<ITask, "title"> & {
  description?: string;
  labels?: string[];
  assignedToUserId?: string | null;
};

export type UpdateTaskDTO = Partial<Pick<ITask, "title" | "description">>;

export type ChangeTaskStatusDTO = {
  status: TaskStatus;
};

export type AssignTaskDTO = {
  assignedToUserId: string;
};

export type AddLabelDTO = {
  label: string;
};

export type TaskResponseDTO = Readonly<ITask>;

export type DashboardOverviewDTO = Readonly<{
  personalTasks: TaskResponseDTO[];
  assignedProjectTasks: TaskResponseDTO[];
  hostedProjectsCount: number;
  memberProjectsCount: number;
}>;
