import mongoose, { Schema, Document } from "mongoose";

// --- Base Interface ---
export interface IUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  role?: "ADMIN" | "USER";
  createdAt: Date;
}

// --- Mongoose Document ---
export interface IUserDocument extends Document<string> {
  _id: string;
  username: string;
  email: string;
  passwordHash: string;
  role?: "ADMIN" | "USER";
  createdAt: Date;
}

// --- OOP Hierarchy (Inheritance & Polymorphism) ---
export abstract class BaseUser {
  private readonly _id: string;
  private readonly _username: string;
  private readonly _email: string;
  private readonly _createdAt: Date;

  constructor(id: string, username: string, email: string, createdAt: Date = new Date()) {
    this._id = id;
    this._username = username;
    this._email = email;
    this._createdAt = createdAt;
  }

  // Encapsulated state exposure
  public get id(): string {
    return this._id;
  }

  public get username(): string {
    return this._username;
  }

  public get email(): string {
    return this._email;
  }

  public get createdAt(): Date {
    return this._createdAt;
  }

  // Polymorphic contracts
  public abstract getRole(): string;
  public abstract canManageAllProjects(): boolean;

  public getDisplaySummary(): string {
    return `${this._username} (${this.getRole()})`;
  }
}

export class AdminUser extends BaseUser {
  public getRole(): string {
    return "ADMIN";
  }

  public canManageAllProjects(): boolean {
    return true;
  }
}

export class StandardUser extends BaseUser {
  public getRole(): string {
    return "USER";
  }

  public canManageAllProjects(): boolean {
    return false;
  }
}

// --- Mongoose Schema & Model ---
export const UserSchema = new Schema<IUserDocument>(
  {
    _id: { type: String, required: true },
    username: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["ADMIN", "USER"], default: "USER" },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false, versionKey: false }
);

export const UserModel = mongoose.model<IUserDocument>("User", UserSchema);

// --- Type-Safe DTOs (using Pick, Partial, Readonly) ---
export type RegisterRequestDTO = Pick<IUser, "username" | "email"> & {
  password: string;
};

export interface LoginRequestDTO {
  identifier: string;
  password: string;
}

export type UpdateUserProfileDTO = Partial<Pick<IUser, "username" | "email">>;

export type UserResponseDTO = Readonly<Pick<IUser, "id" | "username" | "email" | "createdAt">>;

export type AuthResponseDTO = Readonly<{
  user: UserResponseDTO;
  token: string;
}>;
