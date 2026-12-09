# POLITICA DE PRIVACIDAD Y TERMINOS DE USO DE GEOVENTAS

**Ultima actualizacion:** 29 de octubre de 2026  
**Ambito territorial:** Republica del Peru  
**Marco normativo:** Ley N° 29733 (Ley de Proteccion de Datos Personales del Peru) y Decreto Supremo N° 003-2013-JUS (Reglamento de la Ley N° 29733).

---

## 1. Identificacion del responsable del tratamiento

La plataforma **GeoVentas (AppTerrenos)** es operada por la empresa desarrolladora inmobiliaria titular de la instancia, en adelante "La Empresa", con domicilio fiscal en territorio peruano. La Empresa es la responsable del banco de datos personales donde se almacenan y tratan los datos de clientes, prospectos, asesores comerciales y usuarios del sistema.

---

## 2. Finalidad del tratamiento de datos personales

Los datos personales proporcionados por los usuarios a traves de la plataforma web, la aplicacion movil Android o la aplicacion movil iOS son tratados con las siguientes finalidades especificas y legitimas:
1. **Gestion comercial inmobiliaria:** Registro y consulta de disponibilidad de lotes, manzanas y proyectos urbanisticos.
2. **Proceso de venta y contratacion:** Emision de reservas, contratos de compraventa, recibos de amortizacion y cronogramas de financiamiento directo.
3. **Control contable y tesoreria:** Registro y emision de comprobantes de pago, arqueos de caja y liquidacion de comisiones a asesores comerciales.
4. **Comunicaciones comerciales:** Envio de estados de cuenta, avisos de vencimiento de cuotas mediante correo electronico, mensajeria directa o notificaciones push autorizadas.
5. **Seguridad y auditoria:** Registro de trazabilidad y bitacora de auditoria inmutable de transacciones financieras para prevenir fraude y garantizar integridad operativa.

---

## 3. Datos personales recopilados

La plataforma recopila de forma directa los siguientes datos necesarios para las operaciones inmobiliarias:
- **Datos de identificacion:** Nombres y apellidos completos, tipo y numero de documento de identidad (DNI de 8 digitos o RUC de 11 digitos segun SUNAT).
- **Datos de contacto:** Numero de telefono celular (formato peruano de 9 digitos iniciado en 9), direccion postal y direccion de correo electronico.
- **Datos transaccionales y financieros:** Registro de pagos, montos en moneda nacional (soles peruanos - PEN), banco de origen, numero de operacion bancaria, cronogramas de amortizacion y comprobantes adjuntos.
- **Permisos tecnicos del dispositivo (Aplicaciones Moviles):**
  - Acceso al almacenamiento y fotos (`READ_MEDIA_IMAGES` / `READ_EXTERNAL_STORAGE` / `NSPhotoLibraryUsageDescription`): Exclusivamente cuando el usuario decide adjuntar comprobantes de transferencia bancaria o descargar planos parcelarios en su dispositivo.

La plataforma **no recopila** datos sensibles relacionados con origen racial, convicciones religiosas, datos biometricos de acceso o antecedentes penales.

---

## 4. Medidas de seguridad y proteccion de la informacion

La Empresa adopta las medidas tecnicas, organizativas y legales exigidas por la Directiva de Seguridad de la Informacion aprobada por la Autoridad Nacional de Proteccion de Datos Personales:
1. **Cifrado en transito:** Todas las comunicaciones entre los clientes (web, Android, iOS) y el backend se realizan a traves del protocolo HTTPS con certificados TLS 1.2 / TLS 1.3.
2. **Autenticacion sin estado:** Acceso autenticado mediante tokens JWT (JSON Web Tokens) firmados con algoritmo HMAC-SHA256, con tiempo de expiracion acotado y rotacion mediante Refresh Tokens persistidos de forma segura.
3. **Aislamiento multi-empresa:** Cada peticion HTTP esta validada en el middleware `EmpresaContext` para garantizar que ninguna empresa u organizacion pueda consultar o modificar informacion perteneciente a otra.
4. **Auditoria inmutable:** Las operaciones criticas de apertura, cierre de caja y modificacion monetaria estan protegidas por triggers de base de datos que impiden su borrado fisico o alteracion encubierta.

---

## 5. Ejercicio de derechos ARCO (Acceso, Rectificacion, Cancelacion y Oposicion)

De conformidad con la Ley N° 29733, los titulares de datos personales pueden ejercer en cualquier momento sus derechos de:
- **Acceso:** Conocer que datos personales suyos figuran almacenados y las condiciones de su tratamiento.
- **Rectificacion:** Solicitar la correccion de datos inexactos, incompletos o desactualizados.
- **Cancelacion:** Solicitar la supresion de sus datos cuando hayan dejado de ser necesarios para las finalidades autorizadas, salvo obligacion legal de conservacion contable o tributaria.
- **Oposicion:** Oponerse al tratamiento de sus datos para fines comerciales o de prospeccion publicitaria.

Para ejercer estos derechos, el titular o su representante legal puede enviar una solicitud formal dirigida al correo electronico corporativo de atencion o a la direccion fiscal de La Empresa, adjuntando copia legible de su DNI o carnet de extranjeria. La solicitud sera atendida dentro de los plazos establecidos por el Reglamento de la Ley N° 29733.

---

## 6. Terminos y condiciones de uso de la plataforma

1. **Uso autorizado:** El acceso al area privada y administrativa de la plataforma esta reservado exclusivamente a personal autorizado, asesores comerciales y clientes debidamente registrados.
2. **Custodia de credenciales:** Cada usuario es responsable de mantener la confidencialidad de su nombre de usuario, correo y contrasena de acceso. En caso de sospecha de compromiso de su cuenta, debera utilizar el modulo de recuperacion de clave o informar inmediatamente al administrador del sistema.
3. **Validez de planos e informacion tecnica:** Los planos parcelarios y medidas mostradas en el visor vectorial CAD constituyen representaciones geometricas referenciales basadas en los archivos tecnicos DWG/DXF cargados por el departamento de ingenieria.
4. **Modificaciones a la politica:** La Empresa se reserva el derecho de actualizar la presente politica para adaptarla a novedades legislativas o mejoras en la plataforma. Toda modificacion relevante sera comunicada a traves de la aplicacion o del sitio web oficial.
