using System;
using System.IO;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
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

        [JsonPropertyName("id_pdf_cotizacion")]
        public string IdPdfCotizacion { get; set; } = "";

        [JsonPropertyName("solicitud")]
        public SolicitudContacto? Solicitud { get; set; }
    }

    public class RespuestaVaciarPapeleraSolicitudesDTO
    {
        [JsonPropertyName("eliminadas")]
        public int Eliminadas { get; set; }
    }

    [ApiController]
    [Route("api/solicitudes")]
    public class SolicitudContactoController : ControllerBase
    {
        private const long TamanoMaximoPdfBytes = 12L * 1024L * 1024L; // 12 MB

        private readonly SolicitudContactoService servicio;
        private readonly ClienteService clienteService;
        private readonly ProyectoVentaService proyectoService;
        private readonly MemebreteRepository memebreteRepo;
        private readonly AdminAuthService auth;
        private readonly NotificacionCorreoService notificadorCorreo;
        private readonly BitacoraAuditoriaService bitacora;

        public SolicitudContactoController(
            SolicitudContactoService servicio,
            ClienteService clienteService,
            ProyectoVentaService proyectoService,
            MemebreteRepository memebreteRepo,
            AdminAuthService auth,
            NotificacionCorreoService notificadorCorreo,
            BitacoraAuditoriaService bitacora)
        {
            this.servicio = servicio;
            this.clienteService = clienteService;
            this.proyectoService = proyectoService;
            this.memebreteRepo = memebreteRepo;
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

        [HttpGet("papelera")]
        public IActionResult ListarPapelera([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                return Ok(servicio.ListarPapelera());
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo consultar la papelera de solicitudes.");
            }
        }

        [HttpPatch("{id_solicitud:int}/papelera")]
        public IActionResult EnviarAPapelera(
            int id_solicitud,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                var actualizada = servicio.EnviarAPapelera(id_solicitud);
                if (actualizada == null)
                    return NotFound("No se encontró la solicitud activa indicada.");

                return Ok(actualizada);
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo mover la solicitud a la papelera.");
            }
        }

        [HttpPatch("{id_solicitud:int}/restaurar")]
        public IActionResult RestaurarDePapelera(
            int id_solicitud,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                var restaurada = servicio.RestaurarDePapelera(id_solicitud);
                if (restaurada == null)
                    return NotFound("No se encontró la solicitud indicada en la papelera.");

                return Ok(restaurada);
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo restaurar la solicitud desde la papelera.");
            }
        }

        [HttpDelete("papelera")]
        public IActionResult VaciarPapelera([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                int eliminadas = servicio.VaciarPapelera();
                return Ok(new RespuestaVaciarPapeleraSolicitudesDTO { Eliminadas = eliminadas });
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo vaciar la papelera de solicitudes.");
            }
        }

        [HttpDelete("{id_solicitud:int}")]
        public IActionResult EliminarDefinitivamente(
            int id_solicitud,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            try
            {
                var eliminada = servicio.EliminarDefinitivamente(id_solicitud);
                if (eliminada == null)
                    return NotFound("No se encontró la solicitud indicada.");

                return NoContent();
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo eliminar definitivamente la solicitud.");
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

        // cambia el estado de la solicitud a RECHAZADA (siempre libre sin requerir envio previo de PDF)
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
                    $"Solicitud {rechazada.Folio} ({rechazada.Empresa ?? rechazada.Nombre}) marcada como RECHAZADA.");

                return Ok(rechazada);
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo rechazar la solicitud.");
            }
        }

        // aprueba la solicitud conservando su folio LUX-YYYY-NNN (exige que correo_cotizacion_enviado sea TRUE)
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
                var solicitudActual = servicio.ObtenerPorId(id_solicitud);
                if (solicitudActual == null)
                    return NotFound("No se encontró la solicitud indicada.");

                if (!solicitudActual.CorreoCotizacionEnviado)
                {
                    return BadRequest(
                        "Primero debes enviar al cliente el correo con la cotización en PDF antes de aceptar el proyecto.");
                }

                var resultado = servicio.AprobarSolicitud(
                    id_solicitud,
                    datos,
                    clienteService,
                    proyectoService);

                if (resultado == null)
                    return NotFound("No se encontró la solicitud indicada.");

                string rolActor = auth.ObtenerRolToken(token) ?? AdminAuthService.RolDirector;
                string folioTexto = !string.IsNullOrWhiteSpace(resultado.Solicitud.Folio)
                    ? $" con folio {resultado.Solicitud.Folio}"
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

        // envia correo HTML al cliente adjuntando obligatoriamente la cotizacion PDF (desde MongoDB o archivo subido)
        [HttpPost("{id}/enviar-correo")]
        [Consumes("multipart/form-data")]
        [RequestSizeLimit(15_728_640)]
        [RequestFormLimits(MultipartBodyLengthLimit = 15_728_640)]
        public async Task<IActionResult> EnviarCorreoCliente(
            int id,
            [FromForm] EnviarCorreoSolicitudFormDTO? datos,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenValido(token))
                return Unauthorized("Sesión no válida.");

            string? asuntoRecibido = datos?.Asunto;
            string? mensajeRecibido = datos?.Mensaje;
            string? cuerpoRecibido = datos?.Cuerpo;
            string? idMembreteRecibido = datos?.IdMembrete;
            IFormFile? archivoPdfRecibido = datos?.ArchivoPdf;

            if (Request.HasFormContentType &&
                string.IsNullOrWhiteSpace(asuntoRecibido) &&
                string.IsNullOrWhiteSpace(mensajeRecibido) &&
                archivoPdfRecibido == null)
            {
                var formulario = await Request.ReadFormAsync();
                asuntoRecibido = formulario["asunto"].ToString();
                mensajeRecibido = formulario["mensaje"].ToString();
                cuerpoRecibido = formulario["cuerpo"].ToString();
                idMembreteRecibido = formulario["id_membrete"].ToString();
                archivoPdfRecibido = formulario.Files.GetFile("archivo_pdf")
                    ?? (formulario.Files.Count > 0 ? formulario.Files[0] : null);
            }

            string asuntoLimpio = (asuntoRecibido ?? "").Trim();
            string mensajeLimpio = !string.IsNullOrWhiteSpace(mensajeRecibido)
                ? mensajeRecibido.Trim()
                : (cuerpoRecibido ?? "").Trim();

            if (string.IsNullOrWhiteSpace(asuntoLimpio) || asuntoLimpio.Length > 200)
                return BadRequest("El asunto del correo es obligatorio (máximo 200 caracteres).");

            if (string.IsNullOrWhiteSpace(mensajeLimpio) || mensajeLimpio.Length > 8000)
                return BadRequest("Escribe el mensaje para el cliente antes de enviar el correo.");

            bool tieneIdMembrete = !string.IsNullOrWhiteSpace(idMembreteRecibido);
            bool tieneArchivoSubido = archivoPdfRecibido != null && archivoPdfRecibido.Length > 0;

            if (!tieneIdMembrete && !tieneArchivoSubido)
            {
                return BadRequest(
                    "Es obligatorio adjuntar la cotización en PDF (seleccionando del Historial de Membretes o subiendo un archivo .pdf).");
            }

            try
            {
                var solicitud = servicio.ObtenerPorId(id);
                if (solicitud == null)
                    return NotFound("No existe la solicitud indicada.");

                byte[] bytesPdf;
                string idPdfFinal;
                string nombreAdjuntoPdf;

                if (tieneArchivoSubido)
                {
                    if (archivoPdfRecibido!.Length > TamanoMaximoPdfBytes)
                        return BadRequest("El archivo PDF supera el tamaño máximo permitido de 12 MB.");

                    await using (var ms = new MemoryStream())
                    {
                        await archivoPdfRecibido.CopyToAsync(ms);
                        bytesPdf = ms.ToArray();
                    }

                    // validacion real de cabecera binaria %PDF-
                    if (bytesPdf.Length < 5 ||
                        bytesPdf[0] != 0x25 || bytesPdf[1] != 0x50 || bytesPdf[2] != 0x44 || bytesPdf[3] != 0x46)
                    {
                        return BadRequest("El archivo seleccionado no es un documento PDF válido.");
                    }

                    int folioMembrete = await memebreteRepo.ObtenerMenorFolioDisponibleAsync();
                    string nombreClienteDoc = !string.IsNullOrWhiteSpace(solicitud.Empresa)
                        ? solicitud.Empresa.Trim()
                        : solicitud.Nombre.Trim();

                    var docGuardado = await memebreteRepo.GuardarAsync(new MemebretePdf
                    {
                        NumeroFolio = folioMembrete,
                        FechaCreacion = DateTime.UtcNow,
                        NombreCliente = nombreClienteDoc,
                        ArchivoPdf = bytesPdf,
                        TextoOriginal = $"Cotización PDF subida desde equipo para solicitud {solicitud.Folio} — {nombreClienteDoc}"
                    });

                    idPdfFinal = docGuardado.IdDocumento ?? "";
                    nombreAdjuntoPdf = $"Cotizacion_{solicitud.Folio}.pdf";
                }
                else
                {
                    var docMongo = await memebreteRepo.ObtenerAsync(idMembreteRecibido!.Trim());
                    if (docMongo == null || docMongo.ArchivoPdf == null || docMongo.ArchivoPdf.Length == 0)
                    {
                        return BadRequest("No se encontró el PDF seleccionado en el Historial de Membretes de MongoDB.");
                    }

                    bytesPdf = docMongo.ArchivoPdf;
                    idPdfFinal = docMongo.IdDocumento ?? idMembreteRecibido.Trim();
                    nombreAdjuntoPdf = $"Cotizacion_{solicitud.Folio}_MEM-{Math.Max(1, docMongo.NumeroFolio):D5}.pdf";
                }

                await notificadorCorreo.EnviarCorreoClienteSolicitudAsync(
                    solicitud,
                    asuntoLimpio,
                    mensajeLimpio,
                    bytesPdf,
                    nombreAdjuntoPdf);

                var solicitudActualizada = servicio.RegistrarEnvioCorreoCotizacion(id, idPdfFinal) ?? solicitud;

                string rolActor = auth.ObtenerRolToken(token) ?? AdminAuthService.RolDirector;
                bitacora.Registrar(
                    rolActor,
                    "ENVIO_COTIZACION",
                    $"Correo con cotización PDF enviado a {solicitud.Correo} para la solicitud {solicitud.Folio}.");

                return Ok(new RespuestaCorreoEnviadoDTO
                {
                    Enviado = true,
                    Destinatario = solicitud.Correo,
                    IdPdfCotizacion = idPdfFinal,
                    Solicitud = solicitudActualizada
                });
            }
            catch (FormatException)
            {
                return BadRequest("El identificador del documento PDF en MongoDB no es válido.");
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
            catch (Exception error)
            {
                Console.WriteLine("[SolicitudContactoController] Error al guardar solicitud: " + error);
                return StatusCode(500, "No se pudo guardar tu solicitud. Intenta de nuevo más tarde.");
            }
        }
    }
}
