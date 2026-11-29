using System.Text.Json.Serialization;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using LuxmanErp.Services;

namespace LuxmanErp.Controllers
{
    public class LoginDirectivoDTO
    {
        [JsonPropertyName("pin")]
        public string? Pin { get; set; }
    }

    public class RespuestaLoginDirectivoDTO
    {
        [JsonPropertyName("token")]
        public string Token { get; set; } = "";
    }

    // autenticacion exclusiva del Panel Directivo (/directivo — Ing. Raul Romero) validando PIN contra PostgreSQL
    [ApiController]
    [Route("api/directivo")]
    public class DirectivoController : ControllerBase
    {
        private readonly AdminAuthService auth;
        private readonly BitacoraAuditoriaService bitacora;

        public DirectivoController(
            AdminAuthService auth,
            BitacoraAuditoriaService bitacora)
        {
            this.auth = auth;
            this.bitacora = bitacora;
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDirectivoDTO datos)
        {
            string? token = auth.IniciarSesionDirector(datos?.Pin);
            if (token == null)
            {
                await Task.Delay(1000);
                return Unauthorized("PIN incorrecto.");
            }

            bitacora.Registrar(
                AdminAuthService.RolDirector,
                "INICIO_SESION",
                "Inicio de sesión exitoso en el Panel Directivo (/directivo) — Ing. Raúl Romero.");

            return Ok(new RespuestaLoginDirectivoDTO { Token = token });
        }

        [HttpPost("logout")]
        public IActionResult Logout([FromHeader(Name = "X-Admin-Token")] string? token)
        {
            auth.CerrarSesion(token);
            return NoContent();
        }
    }
}
