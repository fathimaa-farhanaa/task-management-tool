import { IUser, UserModel, IUserDocument } from "../models/User";

export interface IUserRepository {
  save(user: IUser): Promise<void>;
  findById(id: string): Promise<IUser | null>;
  findByUsername(username: string): Promise<IUser | null>;
  findByEmail(email: string): Promise<IUser | null>;
  findByUsernameOrEmail(identifier: string): Promise<IUser | null>;
  search(query: string, limit?: number): Promise<IUser[]>;
}

export class UserRepository implements IUserRepository {
  public async save(user: IUser): Promise<void> {
    await UserModel.findByIdAndUpdate(
      user.id,
      {
        _id: user.id,
        username: user.username,
        email: user.email,
        passwordHash: user.passwordHash,
        role: user.role || "USER",
        createdAt: user.createdAt
      },
      { upsert: true, new: true }
    );
  }

  public async findById(id: string): Promise<IUser | null> {
    const doc = await UserModel.findById(id);
    return doc ? this.toModel(doc) : null;
  }

  public async findByUsername(username: string): Promise<IUser | null> {
    const doc = await UserModel.findOne({ username: username.toLowerCase() });
    return doc ? this.toModel(doc) : null;
  }

  public async findByEmail(email: string): Promise<IUser | null> {
    const doc = await UserModel.findOne({ email: email.toLowerCase() });
    return doc ? this.toModel(doc) : null;
  }

  public async findByUsernameOrEmail(identifier: string): Promise<IUser | null> {
    const clean = identifier.trim().toLowerCase();
    const doc = await UserModel.findOne({
      $or: [{ username: clean }, { email: clean }]
    });
    return doc ? this.toModel(doc) : null;
  }

  public async search(query: string, limit: number = 10): Promise<IUser[]> {
    const clean = query.trim().toLowerCase();
    if (!clean) return [];

    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const docs = await UserModel.find({
      $or: [
        { username: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } }
      ]
    }).limit(limit);

    return docs.map((doc) => this.toModel(doc));
  }

  private toModel(doc: IUserDocument): IUser {
    return {
      id: doc._id,
      username: doc.username,
      email: doc.email,
      passwordHash: doc.passwordHash,
      role: doc.role,
      createdAt: doc.createdAt
    };
  }
}
