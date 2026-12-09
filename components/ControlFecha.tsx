import React from 'react';
import { DateInput, DateInputProps, ControlFecha as DateInputControl, obtenerFechaHoyDDMMYYYY } from './ui/DateInput';

export { DateInputProps, obtenerFechaHoyDDMMYYYY };
export const ControlFecha: React.FC<DateInputProps> = DateInputControl;
export default ControlFecha;
