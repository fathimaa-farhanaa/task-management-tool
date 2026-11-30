import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { UnauthorizedError } from "./errors";

export interface IPasswordHasher {
  hash(password: string): Promise<string>;
  compare(password: string, hash: string): Promise<boolean>;
}

export class BcryptPasswordHasher implements IPasswordHasher {
  private readonly saltRounds: number;

  constructor(saltRounds: number = 10) {
    this.saltRounds = saltRounds;
  }

  public async hash(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(this.saltRounds);
    return bcrypt.hash(password, salt);
  }

  public async compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}

export interface ITokenPayload {
  id: string;
  username: string;
}

export interface ITokenService {
  generateToken(payload: ITokenPayload): string;
  verifyToken(token: string): ITokenPayload;
}

export class JwtTokenService implements ITokenService {
  private readonly secretKey: string;
  private readonly expiresIn: string;

  constructor(
    secretKey: string = process.env.JWT_SECRET || "fallback_super_secret_key_change_in_production",
    expiresIn: string = "7d"
  ) {
    this.secretKey = secretKey;
    this.expiresIn = expiresIn;
  }

  public generateToken(payload: ITokenPayload): string {
    const options: SignOptions = {
      expiresIn: this.expiresIn as any
    };
    return jwt.sign({ id: payload.id, username: payload.username }, this.secretKey, options);
  }

  public verifyToken(token: string): ITokenPayload {
    try {
      const decoded = jwt.verify(token, this.secretKey) as { id: string; username: string };
      return {
        id: decoded.id,
        username: decoded.username
      };
    } catch {
      throw new UnauthorizedError("Invalid or expired authentication token");
    }
  }
}
