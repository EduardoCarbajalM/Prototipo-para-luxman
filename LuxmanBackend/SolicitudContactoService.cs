using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text.RegularExpressions;
using Npgsql;
using Microsoft.Extensions.Configuration;
using LuxmanErp.Models;

namespace LuxmanErp.Services
{
    // gestiona en postgres las solicitudes de prospeccion, su folio unico LUX-YYYY-NNN y la regla de cotizacion PDF previa
    public class SolicitudContactoService
    {
        private readonly string cadenaConexion;

        public SolicitudContactoService(IConfiguration configuracion)
        {
            cadenaConexion = configuracion.GetConnectionString("DefaultConnection")
                ?? configuracion.GetConnectionString("LuxmanDb")
                ?? throw new InvalidOperationException("No se encontro la cadena de conexion en el appsettings.");
        }

        // genera el siguiente folio consecutivo LUX-YYYY-NNN y registra automaticamente al cliente en la tabla clientes si no existe su correo
        public (int IdSolicitud, string Folio) Guardar(SolicitudContactoDTO datos)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            string nombreLimpio = datos.Nombre!.Trim();
            string? empresaLimpia = string.IsNullOrWhiteSpace(datos.Empresa) ? null : datos.Empresa.Trim();
            string correoLimpio = datos.Correo!.Trim();
            string telefonoLimpio = datos.Telefono!.Trim();
            string? sectorNormalizado = string.IsNullOrWhiteSpace(datos.Sector)
                ? null
                : ClienteService.NormalizarSector(datos.Sector);
            string sectorCliente = sectorNormalizado ?? "Otro";
            string nombreClienteAlta = !string.IsNullOrWhiteSpace(empresaLimpia)
                ? empresaLimpia!
                : nombreLimpio;

            DateTime ahora = MemebretePdfService.AhoraMexico();

            using var transaccion = conexion.BeginTransaction();

            // 1. Alta automatica en directorio global de clientes si aun no existe ese correo (insensible a mayusculas/minusculas)
            const string sqlExisteCliente = @"
                SELECT 1
                FROM clientes
                WHERE correo IS NOT NULL
                  AND LOWER(TRIM(correo)) = LOWER(TRIM(@correo))
                LIMIT 1;";

            bool existeCliente;
            using (var cmdExisteCliente = new NpgsqlCommand(sqlExisteCliente, conexion, transaccion))
            {
                cmdExisteCliente.Parameters.AddWithValue("correo", correoLimpio);
                existeCliente = cmdExisteCliente.ExecuteScalar() != null;
            }

            if (!existeCliente)
            {
                const string sqlInsertarCliente = @"
                    INSERT INTO clientes (
                        nombre_cliente, sector, rfc_cliente, telefono, correo, tiene_descuento, fecha_alta
                    )
                    VALUES (
                        @nombre_cliente, @sector, NULL, @telefono, @correo, FALSE, NOW()
                    );";

                using var cmdInsertarCliente = new NpgsqlCommand(sqlInsertarCliente, conexion, transaccion);
                cmdInsertarCliente.Parameters.AddWithValue("nombre_cliente", nombreClienteAlta);
                cmdInsertarCliente.Parameters.AddWithValue("sector", sectorCliente);
                cmdInsertarCliente.Parameters.AddWithValue("telefono", telefonoLimpio);
                cmdInsertarCliente.Parameters.AddWithValue("correo", correoLimpio);
                cmdInsertarCliente.ExecuteNonQuery();
            }

            // 2. Registro de la solicitud con folio consecutivo LUX-YYYY-NNN
            var (_, folioGenerado) = ProyectoVentaService.ObtenerSiguienteFolioConsecutivoGlobal(
                conexion,
                ahora,
                transaccion);

            using var comando = new NpgsqlCommand(@"
                INSERT INTO solicitudes_contacto (
                    folio, nombre, empresa, correo, telefono, sector, tipo_equipo, mensaje,
                    estado_solicitud, correo_cotizacion_enviado, atendida, fecha_creacion
                )
                VALUES (
                    @folio, @nombre, @empresa, @correo, @telefono, @sector, @tipo_equipo, @mensaje,
                    'PENDIENTE', FALSE, FALSE, @fecha_creacion
                )
                RETURNING id_solicitud;", conexion, transaccion);

            comando.Parameters.AddWithValue("folio", folioGenerado);
            comando.Parameters.AddWithValue("nombre", nombreLimpio);
            comando.Parameters.AddWithValue("empresa", (object?)empresaLimpia ?? DBNull.Value);
            comando.Parameters.AddWithValue("correo", correoLimpio);
            comando.Parameters.AddWithValue("telefono", telefonoLimpio);
            comando.Parameters.AddWithValue("sector", (object?)sectorNormalizado ?? DBNull.Value);
            comando.Parameters.AddWithValue("tipo_equipo", (object?)datos.TipoEquipo?.Trim() ?? DBNull.Value);
            comando.Parameters.AddWithValue("mensaje", (object?)datos.Mensaje?.Trim() ?? DBNull.Value);
            comando.Parameters.AddWithValue("fecha_creacion", ahora);

            int idCreado = (int)comando.ExecuteScalar()!;
            transaccion.Commit();

            return (idCreado, folioGenerado);
        }

        private static void AsegurarTabla(NpgsqlConnection conexion)
        {
            using (var asegurarColumna = new NpgsqlCommand(@"
                CREATE TABLE IF NOT EXISTS solicitudes_contacto (
                    id_solicitud              SERIAL PRIMARY KEY,
                    folio                     VARCHAR(30),
                    nombre                    VARCHAR(150) NOT NULL,
                    empresa                   VARCHAR(150),
                    correo                    VARCHAR(150) NOT NULL,
                    telefono                  VARCHAR(30) NOT NULL,
                    sector                    VARCHAR(60),
                    tipo_equipo               VARCHAR(100),
                    mensaje                   TEXT,
                    estado_solicitud          VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
                    correo_cotizacion_enviado BOOLEAN NOT NULL DEFAULT FALSE,
                    fecha_correo_cotizacion   TIMESTAMPTZ,
                    id_pdf_cotizacion         VARCHAR(64),
                    atendida                  BOOLEAN DEFAULT FALSE,
                    eliminada                 BOOLEAN NOT NULL DEFAULT FALSE,
                    fecha_eliminacion         TIMESTAMPTZ,
                    fecha_creacion            TIMESTAMP DEFAULT NOW()
                );

                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS folio VARCHAR(30);
                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS sector VARCHAR(60);
                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS estado_solicitud VARCHAR(20) DEFAULT 'PENDIENTE';
                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS correo_cotizacion_enviado BOOLEAN NOT NULL DEFAULT FALSE;
                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS fecha_correo_cotizacion TIMESTAMPTZ;
                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS id_pdf_cotizacion VARCHAR(64);
                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS eliminada BOOLEAN NOT NULL DEFAULT FALSE;
                ALTER TABLE solicitudes_contacto ADD COLUMN IF NOT EXISTS fecha_eliminacion TIMESTAMPTZ;", conexion))
            {
                asegurarColumna.ExecuteNonQuery();
            }

            ProyectoVentaService.AsegurarTabla(conexion);

            using var migrar = new NpgsqlCommand(@"
                UPDATE solicitudes_contacto sc
                SET estado_solicitud = 'APROBADA',
                    atendida = TRUE
                WHERE (sc.estado_solicitud IS NULL OR sc.estado_solicitud = 'PENDIENTE')
                  AND EXISTS (
                      SELECT 1
                      FROM proyectos_venta pv
                      WHERE pv.id_solicitud = sc.id_solicitud
                        AND NOT COALESCE(pv.eliminado, FALSE)
                  );

                UPDATE solicitudes_contacto
                SET estado_solicitud = CASE WHEN COALESCE(atendida, FALSE) THEN 'APROBADA' ELSE 'PENDIENTE' END
                WHERE estado_solicitud IS NULL OR TRIM(estado_solicitud) = '';", conexion);
            migrar.ExecuteNonQuery();
        }

        private const string SelectBase = @"
            SELECT sc.id_solicitud, sc.nombre, sc.empresa, sc.correo, sc.telefono,
                   sc.sector, sc.tipo_equipo, sc.mensaje, sc.atendida, sc.fecha_creacion,
                   COALESCE(NULLIF(TRIM(sc.estado_solicitud), ''),
                            CASE WHEN COALESCE(atendida, FALSE) THEN 'APROBADA' ELSE 'PENDIENTE' END) AS estado_norm,
                   pv.id_proyecto, pv.numero_folio, pv.fecha_creacion AS fecha_proy,
                   sc.folio, pv.folio AS folio_proy_exacto,
                   COALESCE(sc.correo_cotizacion_enviado, FALSE),
                   sc.fecha_correo_cotizacion,
                   sc.id_pdf_cotizacion,
                   COALESCE(sc.eliminada, FALSE),
                   sc.fecha_eliminacion
            FROM solicitudes_contacto sc
            LEFT JOIN LATERAL (
                SELECT p.id_proyecto, p.numero_folio, p.fecha_creacion, p.folio
                FROM proyectos_venta p
                WHERE p.id_solicitud = sc.id_solicitud
                  AND NOT COALESCE(p.eliminado, FALSE)
                ORDER BY p.id_proyecto DESC
                LIMIT 1
            ) pv ON TRUE";

        public List<SolicitudContacto> Listar()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(
                SelectBase + " WHERE NOT COALESCE(sc.eliminada, FALSE) ORDER BY sc.fecha_creacion DESC, sc.id_solicitud DESC;",
                conexion);

            var lista = new List<SolicitudContacto>();
            using var lector = comando.ExecuteReader();
            while (lector.Read())
            {
                lista.Add(Mapear(lector));
            }
            return lista;
        }

        public List<SolicitudContacto> ListarPapelera()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(
                SelectBase + " WHERE COALESCE(sc.eliminada, FALSE) = TRUE ORDER BY sc.fecha_eliminacion DESC NULLS LAST, sc.id_solicitud DESC;",
                conexion);

            var lista = new List<SolicitudContacto>();
            using var lector = comando.ExecuteReader();
            while (lector.Read())
            {
                lista.Add(Mapear(lector));
            }
            return lista;
        }

        public SolicitudContacto? ObtenerPorId(int id_solicitud)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(
                SelectBase + " WHERE sc.id_solicitud = @id_solicitud;",
                conexion);
            comando.Parameters.AddWithValue("id_solicitud", id_solicitud);

            using var lector = comando.ExecuteReader();
            return lector.Read() ? Mapear(lector) : null;
        }

        // marca que la cotizacion en PDF ya fue enviada por correo SMTP al cliente
        public SolicitudContacto? RegistrarEnvioCorreoCotizacion(int id_solicitud, string idPdfCotizacion)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(@"
                UPDATE solicitudes_contacto
                SET correo_cotizacion_enviado = TRUE,
                    fecha_correo_cotizacion = NOW(),
                    id_pdf_cotizacion = @id_pdf
                WHERE id_solicitud = @id_solicitud;", conexion);

            comando.Parameters.AddWithValue("id_pdf", string.IsNullOrWhiteSpace(idPdfCotizacion) ? DBNull.Value : idPdfCotizacion.Trim());
            comando.Parameters.AddWithValue("id_solicitud", id_solicitud);

            if (comando.ExecuteNonQuery() == 0)
                return null;

            return ObtenerPorId(id_solicitud);
        }

        public bool MarcarAtendida(int id_solicitud, bool atendida)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(@"
                UPDATE solicitudes_contacto
                SET atendida = @atendida,
                    estado_solicitud = CASE
                        WHEN @atendida = FALSE AND estado_solicitud <> 'APROBADA' THEN 'PENDIENTE'
                        WHEN @atendida = TRUE AND estado_solicitud = 'PENDIENTE' AND COALESCE(correo_cotizacion_enviado, FALSE) = TRUE THEN 'APROBADA'
                        ELSE estado_solicitud
                    END
                WHERE id_solicitud = @id_solicitud;", conexion);
            comando.Parameters.AddWithValue("atendida", atendida);
            comando.Parameters.AddWithValue("id_solicitud", id_solicitud);
            return comando.ExecuteNonQuery() > 0;
        }

        public SolicitudContacto? ActualizarEstado(int id_solicitud, string? nuevoEstadoTexto)
        {
            string estado = (nuevoEstadoTexto ?? "").Trim().ToUpperInvariant();
            if (estado != "PENDIENTE" && estado != "APROBADA" && estado != "RECHAZADA")
            {
                throw new ArgumentException("El estado_solicitud debe ser PENDIENTE, APROBADA o RECHAZADA.");
            }

            if (estado == "APROBADA")
            {
                var actual = ObtenerPorId(id_solicitud);
                if (actual == null) return null;
                if (!actual.CorreoCotizacionEnviado)
                {
                    throw new ArgumentException("Primero debe enviarse el correo con la cotización en PDF al cliente antes de aprobar la solicitud.");
                }
            }

            bool atendida = estado != "PENDIENTE";

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(@"
                UPDATE solicitudes_contacto
                SET estado_solicitud = @estado,
                    atendida = @atendida
                WHERE id_solicitud = @id_solicitud;", conexion);
            comando.Parameters.AddWithValue("estado", estado);
            comando.Parameters.AddWithValue("atendida", atendida);
            comando.Parameters.AddWithValue("id_solicitud", id_solicitud);

            if (comando.ExecuteNonQuery() == 0)
                return null;

            return ObtenerPorId(id_solicitud);
        }

        public RespuestaAprobacionSolicitudDTO? AprobarSolicitud(
            int id_solicitud,
            AprobarSolicitudDTO? datos,
            ClienteService clienteService,
            ProyectoVentaService proyectoService)
        {
            var solicitud = ObtenerPorId(id_solicitud);
            if (solicitud == null) return null;

            if (!solicitud.CorreoCotizacionEnviado)
            {
                throw new ArgumentException(
                    "Primero debe enviarse el correo con la cotización en PDF al cliente antes de aceptar el proyecto.");
            }

            string nombreCliente = !string.IsNullOrWhiteSpace(solicitud.Empresa)
                ? solicitud.Empresa.Trim()
                : solicitud.Nombre.Trim();

            string sectorNormalizado = string.IsNullOrWhiteSpace(solicitud.Sector)
                ? "Otro"
                : ClienteService.NormalizarSector(solicitud.Sector);

            var clienteVinculado = clienteService.Crear(new ClienteRequestDTO
            {
                NombreCliente = nombreCliente,
                Sector = sectorNormalizado,
                Telefono = solicitud.Telefono,
                Correo = solicitud.Correo
            });

            string nombreProyecto = !string.IsNullOrWhiteSpace(datos?.NombreProyecto)
                ? datos!.NombreProyecto!.Trim()
                : (!string.IsNullOrWhiteSpace(solicitud.TipoEquipo)
                    ? $"{solicitud.TipoEquipo.Trim()} — {clienteVinculado.NombreCliente}"
                    : $"Proyecto en acero inoxidable — {clienteVinculado.NombreCliente}");

            DateTime? fechaCompromiso = ParsearFechaCompromiso(datos?.FechaCompromisoEntrega)
                ?? ExtraerFechaIsoDeMensaje(solicitud.Mensaje);

            decimal montoCotizado = datos?.MontoCotizado ?? 0m;
            decimal porcentajeAnticipo = datos?.PorcentajeAnticipo ?? 50m;

            var proyecto = proyectoService.CrearAprobadoDesdeSolicitud(
                id_solicitud,
                clienteVinculado.IdCliente,
                clienteVinculado.NombreCliente,
                clienteVinculado.Sector,
                nombreProyecto,
                montoCotizado,
                porcentajeAnticipo,
                fechaCompromiso);

            var solicitudActualizada = ObtenerPorId(id_solicitud)!;

            return new RespuestaAprobacionSolicitudDTO
            {
                Solicitud = solicitudActualizada,
                Proyecto = proyecto
            };
        }

        public SolicitudContacto? EnviarAPapelera(int id_solicitud)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(@"
                UPDATE solicitudes_contacto
                SET eliminada = TRUE,
                    fecha_eliminacion = NOW()
                WHERE id_solicitud = @id_solicitud
                  AND NOT COALESCE(eliminada, FALSE);", conexion);
            comando.Parameters.AddWithValue("id_solicitud", id_solicitud);

            if (comando.ExecuteNonQuery() == 0)
                return null;

            return ObtenerPorId(id_solicitud);
        }

        public SolicitudContacto? RestaurarDePapelera(int id_solicitud)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var comando = new NpgsqlCommand(@"
                UPDATE solicitudes_contacto
                SET eliminada = FALSE,
                    fecha_eliminacion = NULL
                WHERE id_solicitud = @id_solicitud
                  AND COALESCE(eliminada, FALSE) = TRUE;", conexion);
            comando.Parameters.AddWithValue("id_solicitud", id_solicitud);

            if (comando.ExecuteNonQuery() == 0)
                return null;

            return ObtenerPorId(id_solicitud);
        }

        public SolicitudContacto? EliminarDefinitivamente(int id_solicitud)
        {
            var existente = ObtenerPorId(id_solicitud);
            if (existente == null)
                return null;

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var transaccion = conexion.BeginTransaction();

            // desvincula de forma segura cualquier proyecto en proyectos_venta para nunca borrar ni fallar por llave foranea
            using (var desvincular = new NpgsqlCommand(@"
                UPDATE proyectos_venta
                SET id_solicitud = NULL
                WHERE id_solicitud = @id_solicitud;", conexion, transaccion))
            {
                desvincular.Parameters.AddWithValue("id_solicitud", id_solicitud);
                desvincular.ExecuteNonQuery();
            }

            int filas;
            using (var eliminar = new NpgsqlCommand(@"
                DELETE FROM solicitudes_contacto
                WHERE id_solicitud = @id_solicitud;", conexion, transaccion))
            {
                eliminar.Parameters.AddWithValue("id_solicitud", id_solicitud);
                filas = eliminar.ExecuteNonQuery();
            }

            transaccion.Commit();
            return filas > 0 ? existente : null;
        }

        public int VaciarPapelera()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var transaccion = conexion.BeginTransaction();

            using (var desvincular = new NpgsqlCommand(@"
                UPDATE proyectos_venta
                SET id_solicitud = NULL
                WHERE id_solicitud IN (
                    SELECT id_solicitud
                    FROM solicitudes_contacto
                    WHERE COALESCE(eliminada, FALSE) = TRUE
                );", conexion, transaccion))
            {
                desvincular.ExecuteNonQuery();
            }

            int eliminadas;
            using (var vaciar = new NpgsqlCommand(@"
                DELETE FROM solicitudes_contacto
                WHERE COALESCE(eliminada, FALSE) = TRUE;", conexion, transaccion))
            {
                eliminadas = vaciar.ExecuteNonQuery();
            }

            transaccion.Commit();
            return eliminadas;
        }

        private static DateTime? ParsearFechaCompromiso(string? fechaIso)
        {
            if (string.IsNullOrWhiteSpace(fechaIso)) return null;
            if (DateTime.TryParseExact(
                    fechaIso.Trim(),
                    "yyyy-MM-dd",
                    CultureInfo.InvariantCulture,
                    DateTimeStyles.None,
                    out DateTime dt))
            {
                return dt.Date;
            }
            return null;
        }

        private static DateTime? ExtraerFechaIsoDeMensaje(string? mensaje)
        {
            if (string.IsNullOrWhiteSpace(mensaje)) return null;
            var match = Regex.Match(mensaje, @"\((20\d{2}-\d{2}-\d{2})\)");
            if (match.Success &&
                DateTime.TryParseExact(
                    match.Groups[1].Value,
                    "yyyy-MM-dd",
                    CultureInfo.InvariantCulture,
                    DateTimeStyles.None,
                    out DateTime dt))
            {
                return dt.Date;
            }
            return null;
        }

        private static SolicitudContacto Mapear(NpgsqlDataReader lector)
        {
            int idSol = lector.GetInt32(0);
            DateTime fechaSol = lector.GetDateTime(9);

            string? folioSolicitud = !lector.IsDBNull(14) ? lector.GetString(14).Trim() : null;
            string? folioProyExacto = !lector.IsDBNull(15) ? lector.GetString(15).Trim() : null;
            bool cotizacionEnviada = !lector.IsDBNull(16) && lector.GetBoolean(16);

            DateTimeOffset? fechaCorreoCotizacion = null;
            if (!lector.IsDBNull(17))
            {
                object valorFecha = lector.GetValue(17);
                if (valorFecha is DateTimeOffset dto)
                    fechaCorreoCotizacion = dto;
                else if (valorFecha is DateTime dt)
                    fechaCorreoCotizacion = new DateTimeOffset(DateTime.SpecifyKind(dt, DateTimeKind.Utc));
            }

            string? idPdfCotizacion = !lector.IsDBNull(18) ? lector.GetString(18).Trim() : null;
            bool eliminada = lector.FieldCount > 19 && !lector.IsDBNull(19) && lector.GetBoolean(19);

            DateTimeOffset? fechaEliminacion = null;
            if (lector.FieldCount > 20 && !lector.IsDBNull(20))
            {
                object valorElim = lector.GetValue(20);
                if (valorElim is DateTimeOffset dtoElim)
                    fechaEliminacion = dtoElim;
                else if (valorElim is DateTime dtElim)
                    fechaEliminacion = new DateTimeOffset(DateTime.SpecifyKind(dtElim, DateTimeKind.Utc));
            }

            string? folioProy = null;
            int? idProy = lector.IsDBNull(11) ? null : lector.GetInt32(11);
            if (idProy.HasValue)
            {
                if (!string.IsNullOrWhiteSpace(folioProyExacto))
                {
                    folioProy = folioProyExacto.ToUpperInvariant();
                }
                else
                {
                    int numFolio = lector.IsDBNull(12) ? idProy.Value : lector.GetInt32(12);
                    DateTime fechaProy = lector.IsDBNull(13) ? fechaSol : lector.GetDateTime(13);
                    folioProy = ProyectoVentaService.FormatearCodigoFolio(numFolio, fechaProy);
                }
            }

            string folioUnificado = !string.IsNullOrWhiteSpace(folioSolicitud)
                ? folioSolicitud.ToUpperInvariant()
                : (!string.IsNullOrWhiteSpace(folioProy)
                    ? folioProy!
                    : ProyectoVentaService.FormatearCodigoFolio(idSol, fechaSol));

            string estado = lector.IsDBNull(10) ? "PENDIENTE" : lector.GetString(10);
            if (idProy.HasValue && estado == "PENDIENTE")
            {
                estado = "APROBADA";
            }

            return new SolicitudContacto
            {
                IdSolicitud = idSol,
                Folio = folioUnificado,
                Nombre = lector.GetString(1),
                Empresa = lector.IsDBNull(2) ? null : lector.GetString(2),
                Correo = lector.GetString(3),
                Telefono = lector.GetString(4),
                Sector = lector.IsDBNull(5) ? null : lector.GetString(5),
                TipoEquipo = lector.IsDBNull(6) ? null : lector.GetString(6),
                Mensaje = lector.IsDBNull(7) ? null : lector.GetString(7),
                Atendida = !lector.IsDBNull(8) && lector.GetBoolean(8),
                Eliminada = eliminada,
                FechaEliminacion = fechaEliminacion,
                FechaCreacion = fechaSol,
                EstadoSolicitud = estado,
                CorreoCotizacionEnviado = cotizacionEnviada,
                FechaCorreoCotizacion = fechaCorreoCotizacion,
                IdPdfCotizacion = idPdfCotizacion,
                IdProyecto = idProy,
                FolioProyecto = folioProy ?? folioUnificado
            };
        }
    }
}
