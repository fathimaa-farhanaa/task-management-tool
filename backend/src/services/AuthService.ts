import crypto from "crypto";
import { IUserRepository } from "../repositories/UserRepository";
import { IPasswordHasher, ITokenService } from "../utils/security";
import {
  AuthResponseDTO,
  LoginRequestDTO,
  RegisterRequestDTO,
  UserResponseDTO
} from "../models/User";
import { BadRequestError, ConflictError, UnauthorizedError } from "../utils/errors";

export interface IAuthService {
  register(dto: RegisterRequestDTO): Promise<AuthResponseDTO>;
  login(dto: LoginRequestDTO): Promise<AuthResponseDTO>;
}

export class AuthService implements IAuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService
  ) {}

  public async register(dto: RegisterRequestDTO): Promise<AuthResponseDTO> {
    const cleanUsername = dto.username.trim().toLowerCase();
    const cleanEmail = dto.email.trim().toLowerCase();

    if (!cleanUsername || !cleanEmail || !dto.password) {
      throw new BadRequestError("All fields are required");
    }

    const existingUser = await this.userRepository.findByUsernameOrEmail(cleanUsername);
    if (existingUser) {
      throw new ConflictError("Username or email already exists");
    }

    const existingEmail = await this.userRepository.findByEmail(cleanEmail);
    if (existingEmail) {
      throw new ConflictError("Email already in use");
    }

    const passwordHash = await this.passwordHasher.hash(dto.password);
    const userId = crypto.randomUUID();

    const newUser = {
      id: userId,
      username: cleanUsername,
      email: cleanEmail,
      passwordHash: passwordHash,
      role: "USER" as const,
      createdAt: new Date()
    };

    await this.userRepository.save(newUser);

    const token = this.tokenService.generateToken({
      id: newUser.id,
      username: newUser.username
    });

    return {
      user: this.toDTO(newUser),
      token
    };
  }

  public async login(dto: LoginRequestDTO): Promise<AuthResponseDTO> {
    const cleanIdentifier = dto.identifier.trim().toLowerCase();
    if (!cleanIdentifier || !dto.password) {
      throw new BadRequestError("Identifier and password are required");
    }

    const user = await this.userRepository.findByUsernameOrEmail(cleanIdentifier);
    if (!user) {
      throw new UnauthorizedError("Invalid credentials");
    }

    const isPasswordValid = await this.passwordHasher.compare(dto.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError("Invalid credentials");
    }

    const token = this.tokenService.generateToken({
      id: user.id,
      username: user.username
    });

    return {
      user: this.toDTO(user),
      token
    };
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
