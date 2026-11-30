using System;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using LuxmanErp.Services;

namespace LuxmanErp.Controllers
{
    public class LoginSistemaAdminDTO
    {
        [JsonPropertyName("contrasena")]
        public string? Contrasena { get; set; }
    }

    public class RespuestaLoginAdminDTO
    {
        [JsonPropertyName("token")]
        public string Token { get; set; } = "";
    }

    public class ActualizarPinDirectorDTO
    {
        [JsonPropertyName("nuevo_pin")]
        public string? NuevoPin { get; set; }

        [JsonPropertyName("confirmar_pin")]
        public string? ConfirmarPin { get; set; }
    }

    public class EstadoSeguridadAdminDTO
    {
        [JsonPropertyName("fecha_actualizacion_pin")]
        public DateTime? FechaActualizacionPin { get; set; }

        [JsonPropertyName("longitud_pin")]
        public int LongitudPin { get; set; } = 5;
    }

    // endpoints exclusivos del Panel de Administrador (/admin — Equipo Linuxeros)
    // nota de seguridad: NO existe ningun endpoint para modificar ADMIN_PASSWORD (solo por variable de entorno en servidor)
    [ApiController]
    [Route("api/admin")]
    public class AdminController : ControllerBase
    {
        private readonly AdminAuthService auth;
        private readonly ConfiguracionSistemaService configSistema;
        private readonly CatalogoImagenService catalogoService;
        private readonly BitacoraAuditoriaService bitacora;
        private readonly SaludRespaldoService saludRespaldo;
        private readonly ActaEntregaService servicioActas;
        private readonly ActaEntregaPdfService servicioActasPdf;

        public AdminController(
            AdminAuthService auth,
            ConfiguracionSistemaService configSistema,
            CatalogoImagenService catalogoService,
            BitacoraAuditoriaService bitacora,
            SaludRespaldoService saludRespaldo,
            ActaEntregaService servicioActas,
            ActaEntregaPdfService servicioActasPdf)
        {
            this.auth = auth;
            this.configSistema = configSistema;
            this.catalogoService = catalogoService;
            this.bitacora = bitacora;
            this.saludRespaldo = saludRespaldo;
            this.servicioActas = servicioActas;
            this.servicioActasPdf = servicioActasPdf;
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginSistemaAdminDTO datos)
        {
            string? token = auth.IniciarSesionAdmin(datos?.Contrasena);
            if (token == null)
            {
                await Task.Delay(1000);
                return Unauthorized("Contraseña de administrador incorrecta.");
            }

            bitacora.Registrar(
                AdminAuthService.RolAdministrador,
                "INICIO_SESION",
                "Inicio de sesión exitoso en el Panel de Administrador (/admin) — Equipo Linuxeros.");

            return Ok(new RespuestaLoginAdminDTO { Token = token });
        }

        [HttpPost("logout")]
        public IActionResult Logout([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            auth.CerrarSesion(token);
            return NoContent();
        }

        // ---------- 1. CATALOGO VISUAL POR SECTOR ----------

        [HttpGet("catalogo")]
        public IActionResult ListarCatalogo([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                return Ok(catalogoService.Listar());
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo consultar el catálogo de imágenes.");
            }
        }

        [HttpPost("catalogo")]
        [RequestSizeLimit(15_728_640)]
        public async Task<IActionResult> SubirImagenCatalogo(
            [FromForm] string? sector,
            [FromForm] string? categoria_equipo,
            [FromForm] IFormFile? imagen,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var creada = await catalogoService.SubirNuevaAsync(sector, categoria_equipo, imagen);

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "SUBIDA_IMAGEN",
                    $"Nueva fotografía subida al catálogo en el sector {creada.Sector} ({creada.CategoriaEquipo}, registro #{creada.IdImagen}).");

                return Ok(creada);
            }
            catch (ArgumentException errorVal)
            {
                return BadRequest(errorVal.Message);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo guardar la imagen en el catálogo: " + error.Message);
            }
        }

        [HttpPut("catalogo/{id_imagen:int}")]
        [RequestSizeLimit(15_728_640)]
        public async Task<IActionResult> ReemplazarImagenCatalogo(
            int id_imagen,
            [FromForm] IFormFile? imagen,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var actualizada = await catalogoService.ReemplazarAsync(id_imagen, imagen);
                if (actualizada == null)
                    return NotFound("No se encontró la imagen indicada en el catálogo.");

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "REEMPLAZO_IMAGEN",
                    $"Fotografía reemplazada en el sector {actualizada.Sector} ({actualizada.CategoriaEquipo}, registro #{actualizada.IdImagen}).");

                return Ok(actualizada);
            }
            catch (ArgumentException errorVal)
            {
                return BadRequest(errorVal.Message);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo reemplazar la imagen: " + error.Message);
            }
        }

        [HttpDelete("catalogo/{id_imagen:int}")]
        public IActionResult EliminarImagenCatalogo(
            int id_imagen,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var resultado = catalogoService.Eliminar(id_imagen);
                if (!resultado.Eliminado)
                    return NotFound("No se encontró la imagen indicada en el catálogo.");

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "ELIMINACION_IMAGEN",
                    $"Fotografía eliminada del catálogo en el sector {resultado.Sector} ({resultado.CategoriaEquipo}, registro #{id_imagen}).");

                return NoContent();
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo eliminar la imagen: " + error.Message);
            }
        }

        // ---------- 2. SEGURIDAD Y ACCESOS (PIN DEL DIRECTOR) ----------

        [HttpGet("seguridad")]
        public IActionResult ObtenerEstadoSeguridad([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                return Ok(new EstadoSeguridadAdminDTO
                {
                    FechaActualizacionPin = configSistema.ObtenerFechaActualizacionPinDirector(),
                    LongitudPin = 5
                });
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo consultar la configuración de seguridad.");
            }
        }

        [HttpPut("pin_director")]
        public IActionResult ActualizarPinDirector(
            [FromBody] ActualizarPinDirectorDTO datos,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            if (datos == null)
                return BadRequest("Envía los datos del nuevo PIN.");

            string nuevoPin = (datos.NuevoPin ?? "").Trim();
            string confirmarPin = (datos.ConfirmarPin ?? "").Trim();

            if (!Regex.IsMatch(nuevoPin, @"^\d{5}$"))
                return BadRequest("El nuevo PIN debe contener exactamente 5 dígitos numéricos.");

            if (!string.Equals(nuevoPin, confirmarPin, StringComparison.Ordinal))
                return BadRequest("La confirmación del PIN no coincide con el nuevo PIN capturado.");

            try
            {
                DateTime fechaAct = configSistema.ActualizarPinDirector(nuevoPin);
                auth.RevocarSesionesDirector();

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "CAMBIO_PIN",
                    "Actualización del PIN de acceso de 5 dígitos del Director (Ing. Raúl Romero).");

                return Ok(new EstadoSeguridadAdminDTO
                {
                    FechaActualizacionPin = fechaAct,
                    LongitudPin = 5
                });
            }
            catch (ArgumentException errorVal)
            {
                return BadRequest(errorVal.Message);
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo actualizar el PIN del Director.");
            }
        }

        // ---------- 3. BITACORA DE AUDITORIA ----------

        [HttpGet("bitacora")]
        public IActionResult ListarBitacora(
            [FromQuery] string? accion,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                return Ok(bitacora.Listar(accion, limite: 300));
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo consultar la bitácora de auditoría.");
            }
        }

        // ---------- 4. ESTADO DEL SISTEMA Y RESPALDO (BACKUP) ----------

        [HttpGet("salud")]
        public async Task<IActionResult> ConsultarSalud([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var estado = await saludRespaldo.VerificarSaludAsync();
                return Ok(estado);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo ejecutar el diagnóstico de salud: " + error.Message);
            }
        }

        [HttpGet("respaldo")]
        public IActionResult DescargarRespaldo([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                byte[] contenido = saludRespaldo.GenerarRespaldoJsonBytes();
                DateTime ahora = MemebretePdfService.AhoraMexico();
                string nombreArchivo = $"luxman_respaldo_{ahora:yyyyMMdd_HHmm}.json";

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "DESCARGA_RESPALDO",
                    "Descarga de respaldo JSON del sistema (clientes, proyectos_venta y solicitudes_contacto).");

                return File(contenido, "application/json; charset=utf-8", nombreArchivo);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo generar el respaldo JSON: " + error.Message);
            }
        }

        // ---------- 5. ACTAS DE ENTREGA LOGISTICA (SOLO ADMINISTRADOR PUEDE ELIMINAR/RESTAURAR) ----------

        [HttpGet("actas_entrega")]
        public IActionResult ListarActasActivas([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                return Ok(servicioActas.Listar());
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudieron consultar las actas de entrega activas: " + error.Message);
            }
        }

        [HttpGet("actas_entrega/papelera")]
        public IActionResult ListarActasPapelera([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                return Ok(servicioActas.ListarPapelera());
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo consultar la papelera de actas de entrega: " + error.Message);
            }
        }

        [HttpGet("actas_entrega/{id_acta:int}/pdf")]
        public IActionResult DescargarPdfActaAdmin(
            int id_acta,
            [FromQuery] bool descargar,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var acta = servicioActas.ObtenerPorId(id_acta);
                if (acta == null)
                    return NotFound("No se encontró el acta de entrega solicitada.");

                byte[] bytesPdf = servicioActasPdf.GenerarPdfActa(acta);
                string nombreArchivo = $"Acta_Entrega_Luxman_{acta.CodigoFolio}.pdf";
                return descargar
                    ? File(bytesPdf, "application/pdf", nombreArchivo)
                    : File(bytesPdf, "application/pdf");
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo generar el PDF del acta: " + error.Message);
            }
        }

        [HttpPatch("actas_entrega/{id_acta:int}/papelera")]
        public IActionResult EnviarActaAPapelera(
            int id_acta,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var acta = servicioActas.EnviarAPapelera(id_acta);
                if (acta == null)
                    return NotFound("No se encontró el acta activa indicada.");

                string refProyecto = !string.IsNullOrWhiteSpace(acta.FolioProyecto)
                    ? acta.FolioProyecto
                    : $"#{acta.IdProyecto}";

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "PAPELERA_ACTA",
                    $"Acta de entrega {acta.CodigoFolio} del proyecto {refProyecto} ({acta.NombreCliente ?? "Sin cliente"}) enviada a la papelera de reciclaje.");

                return Ok(acta);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo enviar el acta a la papelera: " + error.Message);
            }
        }

        [HttpPatch("actas_entrega/{id_acta:int}/restaurar")]
        public IActionResult RestaurarActaDePapelera(
            int id_acta,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var acta = servicioActas.RestaurarDePapelera(id_acta);
                if (acta == null)
                    return NotFound("No se encontró el acta indicada en la papelera.");

                string refProyecto = !string.IsNullOrWhiteSpace(acta.FolioProyecto)
                    ? acta.FolioProyecto
                    : $"#{acta.IdProyecto}";

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "RESTAURACION_ACTA",
                    $"Acta de entrega {acta.CodigoFolio} del proyecto {refProyecto} ({acta.NombreCliente ?? "Sin cliente"}) restaurada desde la papelera de reciclaje.");

                return Ok(acta);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo restaurar el acta de entrega: " + error.Message);
            }
        }

        [HttpDelete("actas_entrega/{id_acta:int}")]
        public IActionResult EliminarActaDefinitivamente(
            int id_acta,
            [FromHeader(Name = "X-Admin-Token")] string? token)
        {
            if (!auth.TokenEsAdmin(token))
                return Unauthorized("Sesión de administrador no válida.");

            try
            {
                var eliminada = servicioActas.EliminarDefinitivamente(id_acta);
                if (eliminada == null)
                    return NotFound("No se encontró el acta indicada en la papelera.");

                string refProyecto = !string.IsNullOrWhiteSpace(eliminada.FolioProyecto)
                    ? eliminada.FolioProyecto
                    : $"#{eliminada.IdProyecto}";

                bitacora.Registrar(
                    AdminAuthService.RolAdministrador,
                    "ELIMINACION_ACTA",
                    $"Eliminación definitiva del acta de entrega {eliminada.CodigoFolio} (proyecto {refProyecto}, cliente {eliminada.NombreCliente ?? "Sin cliente"}, receptor {eliminada.NombreReceptor}).");

                return NoContent();
            }
            catch (ArgumentException errorVal)
            {
                return BadRequest(errorVal.Message);
            }
            catch (Exception error)
            {
                return StatusCode(500, "No se pudo eliminar definitivamente el acta: " + error.Message);
            }
        }
    }
}
