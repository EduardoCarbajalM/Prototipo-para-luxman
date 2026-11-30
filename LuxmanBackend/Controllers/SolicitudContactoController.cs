using System;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using LuxmanErp.Models;
using LuxmanErp.Services;

namespace LuxmanErp.Controllers
{
    public class RespuestaSolicitudCreadaDTO
    {
        [JsonPropertyName("id_solicitud")]
        public int IdSolicitud { get; set; }

        [JsonPropertyName("folio")]
        public string Folio { get; set; } = "";
    }

    public class RespuestaCorreoEnviadoDTO
    {
        [JsonPropertyName("enviado")]
        public bool Enviado { get; set; }

        [JsonPropertyName("destinatario")]
        public string Destinatario { get; set; } = "";
    }

    [ApiController]
    [Route("api/solicitudes")]
    public class SolicitudContactoController : ControllerBase
    {
        private readonly SolicitudContactoService servicio;
        private readonly ClienteService clienteService;
        private readonly ProyectoVentaService proyectoService;
        private readonly AdminAuthService auth;
        private readonly NotificacionCorreoService notificadorCorreo;
        private readonly BitacoraAuditoriaService bitacora;

        public SolicitudContactoController(
            SolicitudContactoService servicio,
            ClienteService clienteService,
            ProyectoVentaService proyectoService,
            AdminAuthService auth,
            NotificacionCorreoService notificadorCorreo,
            BitacoraAuditoriaService bitacora)
        {
            this.servicio = servicio;
            this.clienteService = clienteService;
            this.proyectoService = proyectoService;
            this.auth = auth;
            this.notificadorCorreo = notificadorCorreo;
            this.bitacora = bitacora;
        }

        // solo el panel del ingeniero (con token de sesion) puede ver los datos de los interesados
        [HttpGet]
        public IActionResult Listar([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                return Ok(servicio.Listar());
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudieron consultar las solicitudes.");
            }
        }

        [HttpPatch("{id_solicitud}/atendida")]
        public IActionResult MarcarAtendida(
            int id_solicitud,
            [FromBody] MarcarAtendidaDTO datos,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                return servicio.MarcarAtendida(id_solicitud, datos.Atendida) ? NoContent() : NotFound();
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo actualizar la solicitud.");
            }
        }

        // actualiza el estado comercial de una solicitud (PENDIENTE, APROBADA o RECHAZADA)
        [HttpPatch("{id_solicitud}/estado")]
        public IActionResult ActualizarEstado(
            int id_solicitud,
            [FromBody] ActualizarEstadoSolicitudDTO datos,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            if (datos == null || string.IsNullOrWhiteSpace(datos.EstadoSolicitud))
                return BadRequest("Indica el estado_solicitud requerido.");

            try
            {
                var actualizada = servicio.ActualizarEstado(id_solicitud, datos.EstadoSolicitud);
                if (actualizada == null)
                    return NotFound("No se encontró la solicitud indicada.");

                string rolActor = auth.ObtenerRolToken(token) ?? AdminAuthService.RolDirector;
                if (string.Equals(actualizada.EstadoSolicitud, "APROBADA", StringComparison.OrdinalIgnoreCase))
                {
                    bitacora.Registrar(
                        rolActor,
                        "APROBACION_SOLICITUD",
                        $"Solicitud #{id_solicitud} ({actualizada.Empresa ?? actualizada.Nombre}) marcada como APROBADA.");
                }
                else if (string.Equals(actualizada.EstadoSolicitud, "RECHAZADA", StringComparison.OrdinalIgnoreCase))
                {
                    bitacora.Registrar(
                        rolActor,
                        "RECHAZO_SOLICITUD",
                        $"Solicitud #{id_solicitud} ({actualizada.Empresa ?? actualizada.Nombre}) marcada como RECHAZADA.");
                }

                return Ok(actualizada);
            }
            catch (ArgumentException errorVal)
            {
                return BadRequest(errorVal.Message);
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo actualizar el estado de la solicitud.");
            }
        }

        // cambia el estado de la solicitud a RECHAZADA
        [HttpPatch("{id_solicitud}/rechazar")]
        public IActionResult Rechazar(
            int id_solicitud,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                var rechazada = servicio.ActualizarEstado(id_solicitud, "RECHAZADA");
                if (rechazada == null)
                    return NotFound("No se encontró la solicitud indicada.");

                string rolActor = auth.ObtenerRolToken(token) ?? AdminAuthService.RolDirector;
                bitacora.Registrar(
                    rolActor,
                    "RECHAZO_SOLICITUD",
                    $"Solicitud #{id_solicitud} ({rechazada.Empresa ?? rechazada.Nombre}) marcada como RECHAZADA.");

                return Ok(rechazada);
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo rechazar la solicitud.");
            }
        }

        // aprueba la solicitud creando su registro real en Ventas y Proyectos con folio LUX-YYYY-XXX
        [HttpPost("{id_solicitud}/aprobar")]
        public IActionResult Aprobar(
            int id_solicitud,
            [FromBody] AprobarSolicitudDTO? datos,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                var resultado = servicio.AprobarSolicitud(
                    id_solicitud,
                    datos,
                    clienteService,
                    proyectoService);

                if (resultado == null)
                    return NotFound("No se encontró la solicitud indicada.");

                string rolActor = auth.ObtenerRolToken(token) ?? AdminAuthService.RolDirector;
                string folioTexto = !string.IsNullOrWhiteSpace(resultado.Solicitud.FolioProyecto)
                    ? $" con folio {resultado.Solicitud.FolioProyecto}"
                    : "";

                bitacora.Registrar(
                    rolActor,
                    "APROBACION_SOLICITUD",
                    $"Solicitud #{id_solicitud} ({resultado.Solicitud.Empresa ?? resultado.Solicitud.Nombre}) aprobada{folioTexto}.");

                return Ok(resultado);
            }
            catch (ArgumentException errorVal)
            {
                return BadRequest(errorVal.Message);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo aprobar la solicitud: " + error.Message);
            }
        }

        // envia un correo profesional HTML al correo del cliente registrado en la solicitud con firma institucional automatica
        [HttpPost("{id}/enviar-correo")]
        public async Task<IActionResult> EnviarCorreoCliente(
            int id,
            [FromBody] EnviarCorreoSolicitudDTO datos,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            if (datos == null)
                return BadRequest("No se recibieron los datos del correo.");

            if (string.IsNullOrWhiteSpace(datos.Asunto) || datos.Asunto.Trim().Length > 200)
                return BadRequest("El asunto del correo es obligatorio (máximo 200 caracteres).");

            if (string.IsNullOrWhiteSpace(datos.Cuerpo) || datos.Cuerpo.Trim().Length > 8000)
                return BadRequest("Escribe el cuerpo del mensaje antes de enviar el correo.");

            try
            {
                var solicitud = servicio.ObtenerPorId(id);
                if (solicitud == null)
                    return NotFound("No existe la solicitud indicada.");

                await notificadorCorreo.EnviarCorreoClienteSolicitudAsync(
                    solicitud,
                    datos.Asunto.Trim(),
                    datos.Cuerpo.Trim());

                return Ok(new RespuestaCorreoEnviadoDTO
                {
                    Enviado = true,
                    Destinatario = solicitud.Correo
                });
            }
            catch (ArgumentException errorVal)
            {
                return BadRequest(errorVal.Message);
            }
            catch (InvalidOperationException errorConfig)
            {
                return StatusCode(500, errorConfig.Message);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo enviar el correo por SMTP: " + error.Message);
            }
        }

        // recibe las solicitudes del asistente conversacional de la landing page
        [HttpPost]
        public IActionResult Crear([FromBody] SolicitudContactoDTO datos)
        {
            if (datos == null)
                return BadRequest("No llegaron los datos de la solicitud.");

            if (string.IsNullOrWhiteSpace(datos.Nombre) || datos.Nombre.Length > 150)
                return BadRequest("El nombre es obligatorio.");

            if (string.IsNullOrWhiteSpace(datos.Correo) || datos.Correo.Length > 150
                || !Regex.IsMatch(datos.Correo, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
                return BadRequest("El correo no es válido.");

            if (string.IsNullOrWhiteSpace(datos.Telefono) || datos.Telefono.Length > 30
                || Regex.Replace(datos.Telefono, @"\D", "").Length < 8)
                return BadRequest("El teléfono no es válido.");

            if ((datos.Empresa?.Length ?? 0) > 150 || (datos.TipoEquipo?.Length ?? 0) > 100
                || (datos.Mensaje?.Length ?? 0) > 2000)
                return BadRequest("Alguno de los campos excede la longitud permitida.");

            try
            {
                var (id, folio) = servicio.Guardar(datos);

                // disparo asincrono no bloqueante: envia confirmacion al cliente + aviso interno sin retrasar el guardado
                _ = Task.Run(async () =>
                {
                    await notificadorCorreo.EnviarConfirmacionSolicitudClienteAsync(id, folio, datos);
                    await notificadorCorreo.EnviarNotificacionNuevaSolicitudAsync(id, folio, datos);
                });

                return Ok(new RespuestaSolicitudCreadaDTO
                {
                    IdSolicitud = id,
                    Folio = folio
                });
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo guardar tu solicitud. Intenta de nuevo más tarde.");
            }
        }
    }
}
