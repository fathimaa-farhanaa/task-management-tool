import { IUserRepository } from "../repositories/UserRepository";
import { UserResponseDTO } from "../models/User";
import { NotFoundError } from "../utils/errors";

export interface IUserService {
  getProfile(userId: string): Promise<UserResponseDTO>;
  findByUsername(username: string): Promise<UserResponseDTO>;
  searchUsers(query: string): Promise<UserResponseDTO[]>;
}

export class UserService implements IUserService {
  constructor(private readonly userRepository: IUserRepository) {}

  public async getProfile(userId: string): Promise<UserResponseDTO> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }
    return this.toDTO(user);
  }

  public async findByUsername(username: string): Promise<UserResponseDTO> {
    const user = await this.userRepository.findByUsername(username.trim().toLowerCase());
    if (!user) {
      throw new NotFoundError(`User with username '${username}' not found`);
    }
    return this.toDTO(user);
  }

  public async searchUsers(query: string): Promise<UserResponseDTO[]> {
    const users = await this.userRepository.search(query, 10);
    return users.map((u) => this.toDTO(u));
  }

  private toDTO(user: { id: string; username: string; email: string; createdAt: Date }): UserResponseDTO {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      createdAt: user.createdAt
    };
  }
}
