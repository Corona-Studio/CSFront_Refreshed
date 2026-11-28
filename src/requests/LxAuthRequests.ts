import type IResponse from "@/interfaces/IResponse";
import { type RequestOptions, postAsync } from "@/requests/ApiConstants";

export {
    StoredAccountEmail,
    StoredAuthEmail,
    StoredAuthExpired,
    StoredAuthPassword,
    StoredAuthToken,
    StoredAuthUserId,
    StoredAuthUserName,
    StoredPasswordResetEmail,
    StoredRegistrationVerification
} from "@/helpers/StorageHelper";

export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    username: string;
    password: string;
    turnstileToken: string;
}

export interface PasswordResetConfirmRequest {
    email: string;
    code: string;
    newPassword: string;
}

export interface RawLoginResponse {
    username: string;
    email?: string;
    id: string;
    isPaid: boolean;
    branch: string;
    channel: number;
    token: string;
    expiration: string;
    verificationRequired?: boolean;
    verificationCode?: string;
    verificationCodeExpiresAt?: string;
    qqGroups?: string[];
}

export interface IdentityError {
    code?: string;
    describe?: string;
}

export interface RegisterResponse {
    succeeded: boolean;
    errors?: IdentityError[];
}

export interface RegistrationVerificationInfo {
    username: string;
    verificationCode: string;
    verificationCodeExpiresAt: string;
    qqGroups: string[];
}

function withSignal(options?: RequestOptions) {
    return options?.signal ? { signal: options.signal } : undefined;
}

export function loginAsync(req: LoginRequest, options?: RequestOptions): Promise<IResponse<RawLoginResponse>> {
    return postAsync<RawLoginResponse>("/User/login", req, withSignal(options));
}

export function startVerificationAsync(
    req: LoginRequest,
    options?: RequestOptions
): Promise<IResponse<RegistrationVerificationInfo>> {
    return postAsync<RegistrationVerificationInfo>("/User/verification/start", req, withSignal(options));
}

export function registerAsync(req: RegisterRequest, options?: RequestOptions): Promise<IResponse<RegisterResponse>> {
    return postAsync<RegisterResponse>("/User/register", req, withSignal(options));
}

export function requestPasswordResetAsync(email: string, options?: RequestOptions): Promise<IResponse<unknown>> {
    return postAsync<unknown>("/User/password/reset/request", { email }, withSignal(options));
}

export function confirmPasswordResetAsync(
    req: PasswordResetConfirmRequest,
    options?: RequestOptions
): Promise<IResponse<unknown>> {
    return postAsync<unknown>("/User/password/reset/confirm", req, withSignal(options));
}
