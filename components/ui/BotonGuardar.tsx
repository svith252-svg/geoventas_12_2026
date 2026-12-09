import React from 'react';
import { Save } from 'lucide-react-native';
import { Button, ButtonProps } from './Button';
import { useTheme } from '../../services/themeService';

export interface BotonGuardarProps extends Omit<ButtonProps, 'title'> {
  title?: string;
}

export function BotonGuardar({
  title = 'Guardar',
  variant = 'primary',
  size = 'md',
  icon,
  ...props
}: BotonGuardarProps) {
  const { theme } = useTheme();
  const tokens = theme.tokens;

  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;
  const isSolid = variant === 'primary' || variant === 'danger';
  const defaultIcon = (
    <Save
      size={iconSize}
      color={isSolid ? tokens.textoSobrePrimario : tokens.primario}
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

export const SaveButton = BotonGuardar;
export default BotonGuardar;
