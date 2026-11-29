using System;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace LuxmanErp.Services
{
    // gestiona parametros persistentes del sistema en PostgreSQL (PIN de 5 digitos del Director y banderas internas)
    public class ConfiguracionSistemaService
    {
        public const string ClavePinDirector = "pin_director";
        public const string ClaveCatalogoInicializado = "catalogo_inicializado";

        private readonly string cadenaConexion;
        private readonly string pinInicialPorDefecto;

        public ConfiguracionSistemaService(IConfiguration configuracion)
        {
            cadenaConexion = configuracion.GetConnectionString("DefaultConnection")
                ?? configuracion.GetConnectionString("LuxmanDb")
                ?? throw new InvalidOperationException("No se encontro la cadena de conexion en el appsettings.");

            string? pinEnv = Environment.GetEnvironmentVariable("AdminPin");
            string? pinConf = !string.IsNullOrWhiteSpace(pinEnv) ? pinEnv.Trim() : configuracion["AdminPin"]?.Trim();
            pinInicialPorDefecto = !string.IsNullOrWhiteSpace(pinConf) && Regex.IsMatch(pinConf, @"^\d{5}$")
                ? pinConf
                : "12345";
        }

        public static void AsegurarTabla(NpgsqlConnection conexion, string pinPorDefecto = "12345")
        {
            using var cmd = new NpgsqlCommand(@"
                CREATE TABLE IF NOT EXISTS configuracion_sistema (
                    clave               VARCHAR(80) PRIMARY KEY,
                    valor               TEXT NOT NULL,
                    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
                );

                INSERT INTO configuracion_sistema (clave, valor, fecha_actualizacion)
                VALUES (@clave_pin, @pin_defecto, NOW())
                ON CONFLICT (clave) DO NOTHING;", conexion);

            cmd.Parameters.AddWithValue("clave_pin", ClavePinDirector);
            cmd.Parameters.AddWithValue("pin_defecto", pinPorDefecto);
            cmd.ExecuteNonQuery();
        }

        public void AsegurarInicializacion()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion, pinInicialPorDefecto);
        }

        public string ObtenerPinDirector()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion, pinInicialPorDefecto);

            using var cmd = new NpgsqlCommand(
                "SELECT valor FROM configuracion_sistema WHERE clave = @clave;",
                conexion);
            cmd.Parameters.AddWithValue("clave", ClavePinDirector);

            string? valor = cmd.ExecuteScalar() as string;
            return !string.IsNullOrWhiteSpace(valor) ? valor.Trim() : pinInicialPorDefecto;
        }

        public DateTime? ObtenerFechaActualizacionPinDirector()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion, pinInicialPorDefecto);

            using var cmd = new NpgsqlCommand(
                "SELECT fecha_actualizacion FROM configuracion_sistema WHERE clave = @clave;",
                conexion);
            cmd.Parameters.AddWithValue("clave", ClavePinDirector);

            object? resultado = cmd.ExecuteScalar();
            return resultado is DateTime fecha ? fecha : null;
        }

        public DateTime ActualizarPinDirector(string nuevoPin)
        {
            string limpio = (nuevoPin ?? "").Trim();
            if (!Regex.IsMatch(limpio, @"^\d{5}$"))
            {
                throw new ArgumentException("El PIN del Director debe contener exactamente 5 dígitos numéricos.");
            }

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion, pinInicialPorDefecto);

            DateTime ahora = MemebretePdfService.AhoraMexico();

            using var cmd = new NpgsqlCommand(@"
                INSERT INTO configuracion_sistema (clave, valor, fecha_actualizacion)
                VALUES (@clave, @valor, @ahora)
                ON CONFLICT (clave) DO UPDATE
                SET valor = EXCLUDED.valor,
                    fecha_actualizacion = EXCLUDED.fecha_actualizacion
                RETURNING fecha_actualizacion;", conexion);

            cmd.Parameters.AddWithValue("clave", ClavePinDirector);
            cmd.Parameters.AddWithValue("valor", limpio);
            cmd.Parameters.AddWithValue("ahora", ahora);

            object? res = cmd.ExecuteScalar();
            return res is DateTime f ? f : ahora;
        }
    }
}
