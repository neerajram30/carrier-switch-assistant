import type {
  CareerProfileApiResponse,
  CareerProfileData,
  RoadmapAction,
} from "../types";
import { getAuthHeaders, DEFAULT_DEV_USER_ID } from "@/lib/auth-headers";

export const DEFAULT_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
export { DEFAULT_DEV_USER_ID };

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function parseErrorMessage(
  response: Response,
  defaultMessage: string,
): Promise<string> {
  try {
    const errorData = await response.json();
    if (Array.isArray(errorData.message)) {
      return errorData.message.join(", ");
    }
    return errorData.message || defaultMessage;
  } catch {
    return `${defaultMessage} (Status: ${response.status})`;
  }
}

export async function getCareerProfile(
  apiUrl = DEFAULT_API_URL,
  userId = DEFAULT_DEV_USER_ID,
): Promise<CareerProfileApiResponse | null> {
  const response = await fetch(`${apiUrl}/api/v1/career-profile`, {
    method: "GET",
    headers: getAuthHeaders(userId),
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Failed to load career profile",
    );
    throw new ApiError(message, response.status);
  }

  return response.json();
}

export async function createCareerProfile(
  data: CareerProfileData,
  apiUrl = DEFAULT_API_URL,
  userId = DEFAULT_DEV_USER_ID,
): Promise<CareerProfileApiResponse> {
  const payload: Record<string, unknown> = {
    currentRole: data.currentRole.trim(),
    yearsOfExperience: Number(data.yearsOfExperience),
    skills: data.skills ?? [],
    summary: data.summary?.trim() || null,
    targetRole: data.targetRole?.trim() || null,
  };

  if (data.userPrompt) {
    payload.userPrompt = data.userPrompt;
  }
  if (data.workExperience !== undefined) {
    payload.workExperience = data.workExperience;
  }
  if (data.education !== undefined) {
    payload.education = data.education;
  }
  if (data.projects !== undefined) {
    payload.projects = data.projects;
  }
  if (data.suggestedPaths !== undefined) {
    payload.suggestedPaths = data.suggestedPaths;
  }

  const response = await fetch(`${apiUrl}/api/v1/career-profile`, {
    method: "POST",
    headers: getAuthHeaders(userId),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Failed to create career profile",
    );
    throw new ApiError(message, response.status);
  }

  return response.json();
}

export async function updateCareerProfile(
  data: Partial<CareerProfileData> & { roadmapAction?: RoadmapAction },
  apiUrl = DEFAULT_API_URL,
  userId = DEFAULT_DEV_USER_ID,
): Promise<CareerProfileApiResponse> {
  const payload: Record<string, unknown> = {};

  if (data.currentRole !== undefined) {
    payload.currentRole = data.currentRole.trim();
  }
  if (data.yearsOfExperience !== undefined) {
    payload.yearsOfExperience = Number(data.yearsOfExperience);
  }
  if (data.skills !== undefined) {
    payload.skills = data.skills;
  }
  if (data.summary !== undefined) {
    payload.summary = data.summary.trim() || null;
  }
  if (data.targetRole !== undefined) {
    payload.targetRole = data.targetRole.trim() || null;
  }
  if (data.userPrompt !== undefined) {
    payload.userPrompt = data.userPrompt;
  }
  if (data.workExperience !== undefined) {
    payload.workExperience = data.workExperience;
  }
  if (data.education !== undefined) {
    payload.education = data.education;
  }
  if (data.projects !== undefined) {
    payload.projects = data.projects;
  }
  if (data.suggestedPaths !== undefined) {
    payload.suggestedPaths = data.suggestedPaths;
  }

  if (data.roadmapAction) {
    payload.roadmapAction = data.roadmapAction;
  }

  const response = await fetch(`${apiUrl}/api/v1/career-profile`, {
    method: "PUT",
    headers: getAuthHeaders(userId),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await parseErrorMessage(
      response,
      "Failed to update career profile",
    );
    throw new ApiError(message, response.status);
  }

  return response.json();
}

export async function saveCareerProfile(
  data: CareerProfileData & { roadmapAction?: RoadmapAction },
  isExisting: boolean,
  apiUrl = DEFAULT_API_URL,
  userId = DEFAULT_DEV_USER_ID,
): Promise<CareerProfileApiResponse> {
  if (isExisting || data.roadmapAction) {
    return updateCareerProfile(data, apiUrl, userId);
  }

  try {
    return await createCareerProfile(data, apiUrl, userId);
  } catch (error) {
    // If concurrent creation resulted in 409 Conflict, fall back to update
    if (error instanceof ApiError && error.statusCode === 409) {
      return updateCareerProfile(data, apiUrl, userId);
    }
    throw error;
  }
}
