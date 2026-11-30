import { ITask, TaskModel, ITaskDocument } from "../models/Task";

export interface ITaskRepository {
  save(task: ITask): Promise<void>;
  findById(id: string): Promise<ITask | null>;
  findPersonalTasks(userId: string): Promise<ITask[]>;
  findProjectTasks(projectId: string): Promise<ITask[]>;
  findAssignedProjectTasks(userId: string): Promise<ITask[]>;
  unassignAllTasksForMember(projectId: string, userId: string): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByProjectId(projectId: string): Promise<void>;
}

export class TaskRepository implements ITaskRepository {
  public async save(task: ITask): Promise<void> {
    await TaskModel.findByIdAndUpdate(
      task.id,
      {
        _id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        labels: task.labels,
        type: task.type,
        ownerId: task.ownerId || null,
        projectId: task.projectId || null,
        assignedToUserId: task.assignedToUserId || null,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt
      },
      { upsert: true, new: true }
    );
  }

  public async findById(id: string): Promise<ITask | null> {
    const doc = await TaskModel.findById(id);
    return doc ? this.toModel(doc) : null;
  }

  public async findPersonalTasks(userId: string): Promise<ITask[]> {
    const docs = await TaskModel.find({
      type: "PERSONAL",
      ownerId: userId
    }).sort({ createdAt: -1 });

    return docs.map((doc) => this.toModel(doc));
  }

  public async findProjectTasks(projectId: string): Promise<ITask[]> {
    const docs = await TaskModel.find({
      type: "PROJECT",
      projectId: projectId
    }).sort({ createdAt: -1 });

    return docs.map((doc) => this.toModel(doc));
  }

  public async findAssignedProjectTasks(userId: string): Promise<ITask[]> {
    const docs = await TaskModel.find({
      type: "PROJECT",
      assignedToUserId: userId
    }).sort({ updatedAt: -1 });

    return docs.map((doc) => this.toModel(doc));
  }

  public async unassignAllTasksForMember(projectId: string, userId: string): Promise<void> {
    await TaskModel.updateMany(
      {
        projectId: projectId,
        assignedToUserId: userId
      },
      {
        $set: { assignedToUserId: null, updatedAt: new Date() }
      }
    );
  }

  public async delete(id: string): Promise<void> {
    await TaskModel.findByIdAndDelete(id);
  }

  public async deleteByProjectId(projectId: string): Promise<void> {
    await TaskModel.deleteMany({ projectId: projectId });
  }

  private toModel(doc: ITaskDocument): ITask {
    return {
      id: doc._id,
      title: doc.title,
      description: doc.description,
      status: doc.status,
      labels: doc.labels,
      type: doc.type,
      ownerId: doc.ownerId,
      projectId: doc.projectId,
      assignedToUserId: doc.assignedToUserId,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
  }
}
