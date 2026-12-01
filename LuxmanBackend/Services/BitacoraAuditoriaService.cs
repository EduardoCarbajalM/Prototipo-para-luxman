using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace LuxmanErp.Services
{
    public class RegistroBitacoraDTO
    {
        [JsonPropertyName("id")]
        public int Id { get; set; }

        [JsonPropertyName("fecha_hora")]
        public DateTime FechaHora { get; set; }

        [JsonPropertyName("rol")]
        public string Rol { get; set; } = "";

        [JsonPropertyName("accion")]
        public string Accion { get; set; } = "";

        [JsonPropertyName("detalle")]
        public string Detalle { get; set; } = "";
    }

    // registra automaticamente los eventos criticos del sistema en PostgreSQL (bitacora_auditoria)
    public class BitacoraAuditoriaService
    {
        private readonly string cadenaConexion;

        public BitacoraAuditoriaService(IConfiguration configuracion)
        {
            cadenaConexion = configuracion.GetConnectionString("DefaultConnection")
                ?? configuracion.GetConnectionString("LuxmanDb")
                ?? throw new InvalidOperationException("No se encontro la cadena de conexion en el appsettings.");
        }

        public static void AsegurarTabla(NpgsqlConnection conexion)
        {
            using var cmd = new NpgsqlCommand(@"
                CREATE TABLE IF NOT EXISTS bitacora_auditoria (
                    id         SERIAL PRIMARY KEY,
                    fecha_hora TIMESTAMP NOT NULL DEFAULT NOW(),
                    rol        VARCHAR(40) NOT NULL,
                    accion     VARCHAR(60) NOT NULL,
                    detalle    TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_bitacora_auditoria_fecha ON bitacora_auditoria(fecha_hora DESC, id DESC);
                CREATE INDEX IF NOT EXISTS idx_bitacora_auditoria_accion ON bitacora_auditoria(accion);", conexion);
            cmd.ExecuteNonQuery();
        }

        public void AsegurarInicializacion()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);
        }

        public void Registrar(string rol, string accion, string detalle)
        {
            try
            {
                using var conexion = new NpgsqlConnection(cadenaConexion);
                conexion.Open();
                AsegurarTabla(conexion);

                DateTime ahora = MemebretePdfService.AhoraMexico();

                using var cmd = new NpgsqlCommand(@"
                    INSERT INTO bitacora_auditoria (fecha_hora, rol, accion, detalle)
                    VALUES (@fecha_hora, @rol, @accion, @detalle);", conexion);

                cmd.Parameters.AddWithValue("fecha_hora", ahora);
                cmd.Parameters.AddWithValue("rol", string.IsNullOrWhiteSpace(rol) ? "Sistema" : rol.Trim());
                cmd.Parameters.AddWithValue("accion", string.IsNullOrWhiteSpace(accion) ? "EVENTO" : accion.Trim().ToUpperInvariant());
                cmd.Parameters.AddWithValue("detalle", string.IsNullOrWhiteSpace(detalle) ? "—" : detalle.Trim());
                cmd.ExecuteNonQuery();
            }
            catch (Exception error)
            {
                Console.WriteLine("[Bitacora Aviso] No se pudo registrar evento de auditoria: " + error.Message);
            }
        }

        public List<RegistroBitacoraDTO> Listar(string? filtroAccion = null, int limite = 300)
        {
            var registros = new List<RegistroBitacoraDTO>();
            int tope = Math.Clamp(limite, 1, 1000);
            string filtroLimpio = (filtroAccion ?? "").Trim().ToUpperInvariant();

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            string sqlWhere = "";
            if (!string.IsNullOrEmpty(filtroLimpio) && filtroLimpio != "TODAS" && filtroLimpio != "TODOS")
            {
                if (filtroLimpio == "CATALOGO")
                {
                    sqlWhere = "WHERE accion IN ('SUBIDA_IMAGEN', 'REEMPLAZO_IMAGEN', 'ELIMINACION_IMAGEN')";
                }
                else if (filtroLimpio == "SOLICITUDES")
                {
                    sqlWhere = "WHERE accion IN ('ENVIO_COTIZACION', 'APROBACION_SOLICITUD', 'RECHAZO_SOLICITUD')";
                }
                else if (filtroLimpio == "ACTAS")
                {
                    sqlWhere = "WHERE accion IN ('ACTA_ENTREGA', 'PAPELERA_ACTA', 'RESTAURACION_ACTA', 'ELIMINACION_ACTA')";
                }
                else
                {
                    sqlWhere = "WHERE accion = @accion";
                }
            }

            using var cmd = new NpgsqlCommand($@"
                SELECT id, fecha_hora, rol, accion, detalle
                FROM bitacora_auditoria
                {sqlWhere}
                ORDER BY fecha_hora DESC, id DESC
                LIMIT @limite;", conexion);

            if (sqlWhere == "WHERE accion = @accion")
            {
                cmd.Parameters.AddWithValue("accion", filtroLimpio);
            }
            cmd.Parameters.AddWithValue("limite", tope);

            using var lector = cmd.ExecuteReader();
            while (lector.Read())
            {
                registros.Add(new RegistroBitacoraDTO
                {
                    Id = lector.GetInt32(0),
                    FechaHora = lector.GetDateTime(1),
                    Rol = lector.GetString(2),
                    Accion = lector.GetString(3),
                    Detalle = lector.GetString(4)
                });
            }

            return registros;
        }
    }
}
