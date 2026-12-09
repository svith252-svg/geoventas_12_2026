# MANUAL DE USUARIO Y GUIA OPERATIVA
## PLATAFORMA DE GESTION INMOBILIARIA GEOVENTAS

**Version:** 1.0.0  
**Fecha de emision:** Octubre 2026  
**Audiencia:** Administradores, Gerencia, Personal de Caja, Asesores Comerciales y Soporte Tecnico.

---

## 1. Introduccion y Perfiles de Usuario

La plataforma GeoVentas permite gestionar de manera integral el inventario de terrenos, proyectos inmobiliarios, planos vectoriales AutoCAD (DWG/DXF), cobranzas de cuotas, arqueos de caja y liquidacion de comisiones.

### Perfiles de acceso en el sistema:
1. **Dueno / Gerente General (Owner):** Control total de la organizacion, configuracion de empresa, tramos de comision, metricas financieras globales y resguardos de base de datos.
2. **Administrador de Ventas:** Gestion de proyectos, asignacion de lotes a asesores, aprobacion de separaciones y emision de reportes gerenciales.
3. **Personal de Caja / Tesoreria:** Apertura diaria de turno, saldo inicial en efectivo, registro de ingresos por venta de lotes, egresos operativos, arqueos y cierre de caja.
4. **Asesor Comercial:** Prospeccion de clientes, consulta de disponibilidad de lotes en el visor interactivo, simulaciones de credito y seguimiento de comisiones ganadas.
5. **Cliente / Prospecto:** Acceso a visor publico mediante codigo QR o enlace web para consultar estado referencial de lotes.

---

## 2. Acceso al Sistema y Seguridad

1. Ingrese a la URL corporativa o abra la aplicacion movil GeoVentas.
2. En la pantalla de **Inicio de Sesion**, ingrese su correo electronico y contrasena registrada.
3. Presione el boton **Iniciar Sesion**. El sistema validara sus credenciales emitiendo un token seguro con aislamiento por empresa.
4. Si olvido su contrasena, presione **¿Olvidaste tu contrasena?**, ingrese su correo y recibira un codigo temporal de 6 digitos para restablecer su clave.

---

## 3. Gestion de Proyectos, Manzanas y Lotes

### 3.1 Alta y edicion de Proyectos
- Acceda a **Proyectos > Registro de Proyecto**.
- Complete: Titulo comercial, departamento, provincia, distrito, direccion exacta, area total en m² y descripcion.
- Al guardar, el proyecto quedara disponible para asociarle manzanas y planos parcelarios.

### 3.2 Gestion de Manzanas
- Ingrese a **Gestion de Manzanas**.
- Puede registrar manzanas de forma individual o usar la creacion masiva secuencial (ej. Manzana A a la Z) indicando la cantidad estimada de lotes por manzana.

### 3.3 Registro y mantenimiento de Lotes
- Ingrese a **Lotes > Registro de Lote**.
- Seleccione el proyecto y la manzana correspondiente.
- Defina el numero o codigo de lote, area exacta (m²), precio de lista (en soles S/), perimetro y servicios habilitados (Agua, Luz, Desague).
- Estados operativos de un lote:
  - **Disponible (Verde):** Apto para cotizacion, simulacion y venta.
  - **Reservado (Naranja):** En proceso de separacion con vigencia temporal configurable (por defecto 15 dias).
  - **Vendido (Rojo):** Con contrato firmado o financiamiento activo.

---

## 4. Visor Vectorial de Planos CAD (AutoCAD DXF)

1. Dirijase a la pantalla **Plano CAD**.
2. Presione **Cargar Archivo DXF** y seleccione el archivo plano topografico elaborado en AutoCAD.
3. El motor de procesamiento en segundo plano interpretara las entidades polilineas, capas y coordenadas metricas en el sistema UTM Zona 17S.
4. El visor renderizara el poligono general de la lotizacion permitiendo acercamiento (zoom), desplazamiento (pan) y visualizacion del estado de cada lote mediante codigo de color corporativo.
5. Al pulsar sobre cualquier lote en el plano, se desplegara la ficha tecnica con area, precio y opcion de separacion o simulacion inmediata.

---

## 5. Modulo de Tesoreria y Control Estricto de Caja

El modulo de caja opera bajo el principio de auditoria atomica e inmutable para garantizar la proteccion del dinero.

### 5.1 Apertura de Turno de Caja
- Ingrese a **Caja**.
- Si no existe una caja activa para su usuario, se solicitara el **Saldo Inicial en Efectivo** (monto base en soles).
- Presione **Abrir Caja**. A partir de este momento, el sistema autorizara el registro de cobros y salidas de dinero.
- *Regla de negocio:* Ningun usuario puede registrar cobros si no tiene una caja formalmente abierta.

### 5.2 Registro de Ingresos por Venta de Lotes
- Ingrese a **Cobranzas / Pagos > Registrar Pago**.
- Busque al cliente por DNI, RUC o apellidos.
- Seleccione el lote materia de la transaccion.
- Indique el concepto: Cuota Inicial, Amortizacion Mensual, Separacion o Pago al Contado.
- Seleccione la forma de pago: Efectivo, Transferencia Bancaria, Yape/Plin o Tarjeta.
- Ingrese el numero de operacion bancaria y adjunte el comprobante si aplica.
- Presione **Guardar e Imprimir Recibo**. El saldo del cliente y el estado del lote se actualizaran de forma sincronizada.

### 5.3 Registro de Egresos Operativos
- En la pantalla de **Caja / Egresos**, presione **Registrar Egreso**.
- Ingrese el concepto del gasto (ej. movilidad, mantenimiento, utiles de oficina, honorarios), monto y persona receptora.
- El monto se deducira del efectivo disponible en el turno de caja.

### 5.4 Cierre y Arqueo de Caja
- Al finalizar el turno, dirijase a **Caja** y presione **Arqueo y Cierre**.
- Verifique el resumen consolidado: Total ingresos en efectivo, transferencias bancarias, egresos y saldo final esperado.
- Confirme el recuento fisico de dinero y presione **Cerrar Turno Definitivamente**.
- Se generara un reporte de auditoria inmutable protegido contra eliminaciones.

---

## 6. Simulador de Credito y Cronograma de Pagos

1. Ingrese a **Simulador de Credito**.
2. Seleccione el lote o ingrese manualmente el valor total del terreno.
3. Ingrese el porcentaje o monto de cuota inicial a aportar por el cliente.
4. Seleccione el plazo en meses (opciones sugeridas: 12, 18, 24, 36 cuotas).
5. Defina la tasa de interes efectiva anual pactada.
6. Presione **Calcular Cronograma**.
7. El sistema calculara la cuota mensual fija bajo el sistema de amortizacion francesa, desglosando interes, capital y saldo remanente.
8. Puede exportar el cronograma en formato para impresion o guardarlo asociado al prospecto.

---

## 7. Planilla de Comisiones y Tramos por Asesor

1. Ingrese a **Tramos de Comision** para configurar las escalas comerciales porcentuales segun el rango de valor del lote (ejemplo: 5% en terrenos estandar, 8% en terrenos intermedios, 10% en lotes premium).
2. En **Planilla de Comisiones**, el administrador o gerente visualizara automaticamente las ventas concretadas por cada asesor en el periodo.
3. El sistema aplica la formula segun los tramos configurados y permite marcar las comisiones como Liquidadas o Pagadas, registrando la fecha y comprobante correspondiente.

---

## 8. Modulo de Impresion, Reportes y Copias de Seguridad

- **Impresion de Documentos:** En **Impresion de Lotes** podra generar formatos listos para impresion de contratos de reserva, constancias de pago, padron de propietarios e inventario de lotes disponibles.
- **Copias de Seguridad (Backup):** El usuario con rol Owner puede dirigirse a **Mantenimiento > Copias de Seguridad** y pulsar **Generar Respaldo**. Se descargara de forma inmediata un archivo comprimido .ZIP con la copia de la base de datos para resguardo preventivo.
