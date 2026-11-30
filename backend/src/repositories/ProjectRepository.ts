import { Project, ProjectModel, IProjectDocument } from "../models/Project";

export interface IProjectRepository {
  save(project: Project): Promise<void>;
  findById(id: string): Promise<Project | null>;
  findByUserId(userId: string): Promise<Project[]>;
  delete(id: string): Promise<void>;
}

export class ProjectRepository implements IProjectRepository {
  public async save(project: Project): Promise<void> {
    await ProjectModel.findByIdAndUpdate(
      project.id,
      {
        _id: project.id,
        title: project.title,
        description: project.description,
        hostId: project.hostId,
        members: project.members.map((m) => ({
          userId: m.userId,
          label: m.label,
          joinedAt: m.joinedAt
        })),
        createdAt: project.createdAt,
        updatedAt: project.updatedAt
      },
      { upsert: true, new: true }
    );
  }

  public async findById(id: string): Promise<Project | null> {
    const doc = await ProjectModel.findById(id);
    return doc ? this.toClass(doc) : null;
  }

  public async findByUserId(userId: string): Promise<Project[]> {
    const docs = await ProjectModel.find({
      $or: [{ hostId: userId }, { "members.userId": userId }]
    }).sort({ updatedAt: -1 });

    return docs.map((doc) => this.toClass(doc));
  }

  public async delete(id: string): Promise<void> {
    await ProjectModel.findByIdAndDelete(id);
  }

  private toClass(doc: IProjectDocument): Project {
    return new Project(
      doc._id,
      doc.title,
      doc.hostId,
      doc.description,
      doc.members.map((m) => ({
        userId: m.userId,
        label: m.label,
        joinedAt: m.joinedAt
      })),
      doc.createdAt,
      doc.updatedAt
    );
  }
}
