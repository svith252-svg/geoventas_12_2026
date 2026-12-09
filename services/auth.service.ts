import { api } from './api';
import { clearUserSession } from './sessionStorage';

export interface LoginParams {
  email: string;
  password: string;
  remember?: boolean;
}

export interface RegisterParams {
  email: string;
  password: string;
  nombre: string;
  apellido: string;
  dni: string;
}

export interface AuthResponse {
  user: {
    id?: string | number;
    email: string;
    nombre?: string;
    apellido?: string;
    role: string;
    [key: string]: any;
  };
  token?: string;
}

export const authService = {
  login: async (credentials: LoginParams, _remember = true): Promise<AuthResponse> => {
    const res = await api.login({
      email: credentials.email,
      password: credentials.password,
    });

    if (res && res.success && res.data) {
      return {
        user: {
          id: res.data.id,
          email: res.data.email || credentials.email,
          nombre: res.data.nombre,
          role: res.data.rol || 'Asesor de Ventas',
        },
        token: res.data.token,
      };
    }

    const err: any = new Error(res?.message || 'Correo o contraseña incorrectos.');
    err.response = {
      status: 401,
      data: { message: res?.message || 'Correo o contraseña incorrectos.' },
    };
    throw err;
  },

  register: async (data: RegisterParams): Promise<AuthResponse> => {
    return {
      user: {
        email: data.email,
        nombre: data.nombre,
        apellido: data.apellido,
        role: 'Asesor de Ventas',
      },
    };
  },

  logout: async (): Promise<void> => {
    try {
      await api.logout();
    } catch {
      // Silencioso ante fallos de red al cerrar sesión
    } finally {
      clearUserSession();
    }
  },

  validate: async (): Promise<boolean> => {
    try {
      const res = await api.validateSession();
      return !!(res && res.success);
    } catch {
      return false;
    }
  },
};

