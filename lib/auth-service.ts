import axios from "axios";
import { traducir } from "./errores";
// Asumiendo que estos tipos están definidos en tu frontend
import { RegisterDto, LoginDto } from "@/app/auth/types/auth";

// URL base de tu API, usa un fallback por seguridad
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000/api/v1";

export interface LoginResponse {
  token: string;
  email: string;
  name: string;
}

export interface PostResponse {
  message: string;
}

// --- FUNCIÓN DE UTILIDAD PARA LANZAR ERRORES ---
/**
 * Maneja errores de Axios y lanza un error con un mensaje más amigable o detallado.
 */
const throwApiError = (error: unknown, defaultMessage: string): never => {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) {
      throw new Error("El correo o la contraseña no son correctos.");
    }

    // Intenta obtener el mensaje de error de la respuesta del API (típico de NestJS)
    const apiMessage =
      error.response?.data?.message ||
      (typeof error.response?.data === "string" ? error.response.data : null) ||
      error.message;

    throw new Error(traducir(apiMessage, error.response?.status ?? 0) || defaultMessage);
  }

  throw new Error(defaultMessage);
};

// ----------------------------------------------------------------------
// 1. AUTENTICACIÓN
// ----------------------------------------------------------------------

export const registerUser = async (
  data: RegisterDto
): Promise<PostResponse> => {
  try {
    // Endpoint: POST /auth/register
    const response = await axios.post(`${API_BASE_URL}/auth/register`, data);
    return response.data;
  } catch (error) {
    throwApiError(error, "Error desconocido al registrar.");
    return { message: "Error desconocido" };
  }
};

export const loginUser = async (data: LoginDto): Promise<LoginResponse> => {
  try {
    // Endpoint: POST /auth/login
    const response = await axios.post(`${API_BASE_URL}/auth/login`, data);
    const { token, email, name } = response.data;

    // Guardar token y datos del usuario en el navegador
    if (typeof window !== "undefined") {
      localStorage.setItem("authToken", token);
      localStorage.setItem("email", email);
      localStorage.setItem("name", name);
    }

    return { token, email, name };
  } catch (error) {
    throwApiError(
      error,
      "No se pudo iniciar sesión. Verifique sus credenciales."
    );
    return { token: "", email: "", name: "" };
  }
};
