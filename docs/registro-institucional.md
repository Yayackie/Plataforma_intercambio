# Registro institucional y bienvenida

3 de diciembre de 2026.

La pantalla pública ofrece Crear cuenta e Iniciar sesión. La bienvenida usa una animación de entrada breve y respeta la preferencia de movimiento reducido. Los usuarios con sesión vigente conservan el acceso directo a la aplicación.

El registro solicita nombre, correo, carrera habilitada, semestre de 1 a 9 y contraseña de 8 a 128 caracteres con confirmación. GET /api/register entrega únicamente nombres de carreras disponibles. POST /api/register valida los datos en el servidor, normaliza el correo y acepta exclusivamente el dominio exacto itesa.edu.mx. El rol se fija en Estudiante y el estado en Activo, independientemente del cuerpo recibido. La restricción única de correo evita duplicados, incluso con solicitudes concurrentes.

Después del alta se muestra una confirmación y se solicita iniciar sesión con el mecanismo existente. El registro comprueba el formato y dominio del correo; no envía un mensaje de verificación ni demuestra la titularidad del buzón. Mantiene el almacenamiento de contraseñas ya utilizado por el proyecto.

Validación: test-registration.cjs (dominio, entradas inválidas, carreras deshabilitadas, rol, duplicados, concurrencia, inicio de sesión, JSON inválido y origen); test-profile-password.cjs; TypeScript y compilación de producción. En navegador local se comprobó el alta de una cuenta ficticia, acceso como estudiante, cierre de sesión y presentación en móvil y escritorio, incluida la preferencia nocturna previamente guardada. Las cuentas de QA se crearon solo en la base local.
