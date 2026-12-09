// Ambient type declarations for Web / Next.js modules
declare module 'next/navigation' {
  export function useRouter(): {
    push: (url: string) => void;
    replace: (url: string) => void;
    refresh: () => void;
    back: () => void;
    forward: () => void;
    prefetch: (url: string) => void;
  };
}

declare module 'next/link' {
  export interface LinkProps {
    href: string;
    className?: string;
    children?: import('react').ReactNode;
    [key: string]: any;
  }
  const Link: import('react').FC<LinkProps>;
  export default Link;
}

declare module 'axios' {
  export interface AxiosResponse<T = any> {
    data: T;
    status: number;
    statusText: string;
    headers: any;
    config: any;
  }

  export interface AxiosError<T = any> extends Error {
    config?: any;
    code?: string;
    request?: any;
    response?: {
      data?: T;
      status: number;
      statusText?: string;
      headers?: any;
    };
    isAxiosError: boolean;
  }

  const axios: {
    isAxiosError: (payload: any) => payload is AxiosError;
    get: <T = any>(url: string, config?: any) => Promise<AxiosResponse<T>>;
    post: <T = any>(url: string, data?: any, config?: any) => Promise<AxiosResponse<T>>;
  };

  export default axios;
}

declare module 'lucide-react' {
  export interface IconProps {
    size?: number | string;
    color?: string;
    strokeWidth?: number | string;
    className?: string;
    [key: string]: any;
  }
  export const Mail: import('react').FC<IconProps>;
  export const Lock: import('react').FC<IconProps>;
  export const User: import('react').FC<IconProps>;
  export const IdCard: import('react').FC<IconProps>;
  export const Eye: import('react').FC<IconProps>;
  export const EyeOff: import('react').FC<IconProps>;
  export const Facebook: import('react').FC<IconProps>;
  export const Twitter: import('react').FC<IconProps>;
  export const Instagram: import('react').FC<IconProps>;
  export const Linkedin: import('react').FC<IconProps>;
}

declare module 'react-native-svg' {
  import * as React from 'react';
  export interface SvgProps {
    color?: string;
    size?: number | string;
    stroke?: string;
    strokeWidth?: number | string;
    fill?: string;
    style?: any;
    className?: string;
    width?: number | string;
    height?: number | string;
    viewBox?: string;
    children?: React.ReactNode;
    [key: string]: any;
  }
  export interface PathProps {
    d?: string;
    fill?: string;
    stroke?: string;
    strokeWidth?: number | string;
    strokeLinecap?: 'round' | 'butt' | 'square';
    strokeLinejoin?: 'round' | 'miter' | 'bevel';
    opacity?: number | string;
    [key: string]: any;
  }
  export const Svg: React.ComponentType<SvgProps>;
  export const Path: React.ComponentType<PathProps>;
  export default Svg;
}

declare module 'expo' {
  import * as React from 'react';
  export function registerRootComponent(component: React.ComponentType<any>): void;
}

declare module 'react-native-qrcode-svg' {
  import * as React from 'react';
  export interface QRCodeProps {
    value?: string;
    size?: number;
    color?: string;
    backgroundColor?: string;
    logo?: any;
    logoSize?: number;
    logoBackgroundColor?: string;
    logoMargin?: number;
    logoBorderRadius?: number;
    quietZone?: number;
    enableLinearGradient?: boolean;
    gradientDirection?: string[];
    linearGradient?: string[];
    ecl?: 'L' | 'M' | 'Q' | 'H';
    getRef?: (c: any) => void;
    onError?: (error: any) => void;
  }
  const QRCode: React.FC<QRCodeProps>;
  export default QRCode;
}

