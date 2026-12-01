using System;
using System.Collections.Concurrent;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;

namespace LuxmanErp.Services
{
    // gestiona sesiones en memoria separadas por rol: Director (/directivo, PIN en PostgreSQL) y Administrador (/admin, ADMIN_PASSWORD)
    public class AdminAuthService
    {
        public const string RolDirector = "Director";
        public const string RolAdministrador = "Administrador";

        private static readonly TimeSpan DuracionSesionDirector = TimeSpan.FromDays(30);
        private static readonly TimeSpan DuracionSesionAdmin = TimeSpan.FromDays(7);

        private record SesionActiva(string Rol, DateTime Vence);

        private readonly IConfiguration configuracion;
        private readonly ConfiguracionSistemaService configuracionSistema;
        private readonly ConcurrentDictionary<string, SesionActiva> sesiones = new();

        public AdminAuthService(
            IConfiguration configuracion,
            ConfiguracionSistemaService configuracionSistema)
        {
            this.configuracion = configuracion;
            this.configuracionSistema = configuracionSistema;
        }

        private string ObtenerPasswordAdminServidor()
        {
            string? env = Environment.GetEnvironmentVariable("ADMIN_PASSWORD");
            if (!string.IsNullOrEmpty(env)) return env;

            string? conf = configuracion["ADMIN_PASSWORD"];
            if (!string.IsNullOrEmpty(conf)) return conf;

            return "Linuxeros";
        }

        private static bool ComparacionSegura(string? entrada, string esperado)
        {
            if (string.IsNullOrEmpty(entrada)) return false;

            byte[] hashEntrada = SHA256.HashData(Encoding.UTF8.GetBytes(entrada));
            byte[] hashEsperado = SHA256.HashData(Encoding.UTF8.GetBytes(esperado));
            return CryptographicOperations.FixedTimeEquals(hashEntrada, hashEsperado);
        }

        private void LimpiarSesionesVencidas()
        {
            DateTime ahoraUtc = DateTime.UtcNow;
            foreach (var vencida in sesiones.Where(s => s.Value.Vence < ahoraUtc).Select(s => s.Key).ToList())
            {
                sesiones.TryRemove(vencida, out _);
            }
        }

        private string EmitirToken(string rol, TimeSpan duracion)
        {
            LimpiarSesionesVencidas();
            string token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            sesiones[token] = new SesionActiva(rol, DateTime.UtcNow.Add(duracion));
            return token;
        }

        // valida el PIN de 5 digitos del Ing. Raul directamente contra PostgreSQL (configuracion_sistema)
        public string? IniciarSesionDirector(string? pin)
        {
            string pinActual = configuracionSistema.ObtenerPinDirector();
            if (!ComparacionSegura(pin, pinActual))
                return null;

            return EmitirToken(RolDirector, DuracionSesionDirector);
        }

        // valida la contrasena del equipo Linuxeros contra la variable de entorno ADMIN_PASSWORD
        public string? IniciarSesionAdmin(string? contrasena)
        {
            string passwordServidor = ObtenerPasswordAdminServidor();
            if (!ComparacionSegura(contrasena, passwordServidor))
                return null;

            return EmitirToken(RolAdministrador, DuracionSesionAdmin);
        }

        public bool TokenValido(string? token)
        {
            return token != null && sesiones.TryGetValue(token, out var sesion) && sesion.Vence > DateTime.UtcNow;
        }

        public bool TokenEsAdmin(string? token)
        {
            return token != null
                && sesiones.TryGetValue(token, out var sesion)
                && sesion.Vence > DateTime.UtcNow
                && string.Equals(sesion.Rol, RolAdministrador, StringComparison.Ordinal);
        }

        public string? ObtenerRolToken(string? token)
        {
            if (token != null && sesiones.TryGetValue(token, out var sesion) && sesion.Vence > DateTime.UtcNow)
            {
                return sesion.Rol;
            }
            return null;
        }

        public void RevocarSesionesDirector()
        {
            foreach (var clave in sesiones.Where(s => s.Value.Rol == RolDirector).Select(s => s.Key).ToList())
            {
                sesiones.TryRemove(clave, out _);
            }
        }

        public void CerrarSesion(string? token)
        {
            if (token != null) sesiones.TryRemove(token, out _);
        }
    }
}
