import React from 'react';
import { DoorOpen } from 'lucide-react-native';
import { Button, ButtonProps } from './Button';
import { useTheme } from '../../services/themeService';

export interface BotonCancelarProps extends Omit<ButtonProps, 'title'> {
  title?: string;
}

export function BotonCancelar({
  title = 'Cancelar',
  variant = 'outline',
  size = 'md',
  icon,
  ...props
}: BotonCancelarProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;

  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;
  const isSolid = variant === 'primary' || variant === 'danger';
  const defaultIcon = (
    <DoorOpen
      size={iconSize}
      color={
        isSolid
          ? tokens.textoSobrePrimario
          : variant === 'outline' || variant === 'secondary'
          ? tokens.texto
          : tokens.primario
      }
    />
  );

  return (
    <Button
      title={title}
      variant={variant}
      size={size}
      icon={icon !== undefined ? icon : defaultIcon}
      {...props}
    />
  );
}

export const CancelButton = BotonCancelar;
export default BotonCancelar;
