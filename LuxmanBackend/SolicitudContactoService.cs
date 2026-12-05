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

        // sincroniza al arrancar todas las solicitudes activas previas hacia el directorio de clientes
        public void AsegurarInicializacion()
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);
            ClienteService.AsegurarTablaYSemilla(conexion);

            var pendientesSincronizar = new List<(string Nombre, string? Empresa, string Correo, string Telefono, string? Sector)>();
            using (var cmd = new NpgsqlCommand(@"
                SELECT nombre, empresa, correo, telefono, sector
                FROM solicitudes_contacto
                WHERE NOT COALESCE(eliminada, FALSE)
                ORDER BY id_solicitud ASC;", conexion))
            {
                using var lector = cmd.ExecuteReader();
                while (lector.Read())
                {
                    pendientesSincronizar.Add((
                        lector.IsDBNull(0) ? "" : lector.GetString(0),
                        lector.IsDBNull(1) ? null : lector.GetString(1),
                        lector.IsDBNull(2) ? "" : lector.GetString(2),
                        lector.IsDBNull(3) ? "" : lector.GetString(3),
                        lector.IsDBNull(4) ? null : lector.GetString(4)
                    ));
                }
            }

            foreach (var item in pendientesSincronizar)
            {
                if (string.IsNullOrWhiteSpace(item.Correo) && string.IsNullOrWhiteSpace(item.Nombre))
                    continue;

                string? sectorNorm = string.IsNullOrWhiteSpace(item.Sector)
                    ? null
                    : ClienteService.NormalizarSector(item.Sector);

                SincronizarClienteDesdeSolicitud(
                    conexion,
                    item.Nombre.Trim(),
                    string.IsNullOrWhiteSpace(item.Empresa) ? null : item.Empresa.Trim(),
                    item.Correo.Trim(),
                    item.Telefono.Trim(),
                    sectorNorm ?? "Otro");
            }
        }

        private static void SincronizarClienteDesdeSolicitud(
            NpgsqlConnection conexion,
            string nombreLimpio,
            string? empresaLimpia,
            string correoLimpio,
            string telefonoLimpio,
            string sectorCliente)
        {
            string nombreClienteAlta = !string.IsNullOrWhiteSpace(empresaLimpia)
                ? empresaLimpia!
                : nombreLimpio;

            if (string.IsNullOrWhiteSpace(nombreClienteAlta))
                return;

            string nombreContactoAlta = !string.IsNullOrWhiteSpace(nombreLimpio)
                ? nombreLimpio
                : "Por definir";

            if (nombreClienteAlta.Length > 150)
                nombreClienteAlta = nombreClienteAlta.Substring(0, 150);
            if (nombreContactoAlta.Length > 200)
                nombreContactoAlta = nombreContactoAlta.Substring(0, 200);
            if (telefonoLimpio.Length > 30)
                telefonoLimpio = telefonoLimpio.Substring(0, 30);
            if (correoLimpio.Length > 150)
                correoLimpio = correoLimpio.Substring(0, 150);

            bool tieneContactoReal = !string.IsNullOrWhiteSpace(nombreContactoAlta)
                && !string.Equals(nombreContactoAlta, "Por definir", StringComparison.OrdinalIgnoreCase);

            try
            {
                // A) Si ya existe un cliente con el mismo nombre_cliente (activo o eliminado), reactiva y actualiza nombre_contacto / contacto
                int? idPorNombre = null;
                using (var cmdPorNombre = new NpgsqlCommand(@"
                    SELECT id_cliente
                    FROM clientes
                    WHERE LOWER(TRIM(nombre_cliente)) = LOWER(TRIM(@nombre_cliente))
                    ORDER BY COALESCE(eliminado, FALSE) ASC, id_cliente ASC
                    LIMIT 1;", conexion))
                {
                    cmdPorNombre.Parameters.AddWithValue("nombre_cliente", nombreClienteAlta);
                    object? resNombre = cmdPorNombre.ExecuteScalar();
                    if (resNombre != null)
                        idPorNombre = Convert.ToInt32(resNombre);
                }

                if (idPorNombre.HasValue)
                {
                    using var cmdReactivarNombre = new NpgsqlCommand(@"
                        UPDATE clientes
                        SET eliminado = FALSE,
                            nombre_contacto = CASE
                                WHEN @tiene_contacto_real THEN @nombre_contacto
                                ELSE COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir')
                            END,
                            telefono = COALESCE(NULLIF(@telefono, ''), telefono),
                            correo = COALESCE(NULLIF(@correo, ''), correo),
                            sector = CASE WHEN @sector <> 'Otro' THEN @sector ELSE COALESCE(NULLIF(TRIM(sector), ''), 'Otro') END
                        WHERE id_cliente = @id_cliente;", conexion);
                    cmdReactivarNombre.Parameters.AddWithValue("tiene_contacto_real", tieneContactoReal);
                    cmdReactivarNombre.Parameters.AddWithValue("nombre_contacto", nombreContactoAlta);
                    cmdReactivarNombre.Parameters.AddWithValue("telefono", telefonoLimpio);
                    cmdReactivarNombre.Parameters.AddWithValue("correo", correoLimpio);
                    cmdReactivarNombre.Parameters.AddWithValue("sector", sectorCliente);
                    cmdReactivarNombre.Parameters.AddWithValue("id_cliente", idPorNombre.Value);
                    cmdReactivarNombre.ExecuteNonQuery();
                    return;
                }

                // B) Verificar si ya existe un registro en clientes con el mismo correo (insensible a mayusculas/minusculas)
                int? idPorCorreo = null;
                bool estabaEliminado = false;
                if (!string.IsNullOrWhiteSpace(correoLimpio))
                {
                    using var cmdPorCorreo = new NpgsqlCommand(@"
                        SELECT id_cliente, COALESCE(eliminado, FALSE)
                        FROM clientes
                        WHERE correo IS NOT NULL
                          AND LOWER(TRIM(correo)) = LOWER(TRIM(@correo))
                        ORDER BY COALESCE(eliminado, FALSE) ASC, id_cliente DESC
                        LIMIT 1;", conexion);
                    cmdPorCorreo.Parameters.AddWithValue("correo", correoLimpio);
                    using var lectorCorreo = cmdPorCorreo.ExecuteReader();
                    if (lectorCorreo.Read())
                    {
                        idPorCorreo = lectorCorreo.GetInt32(0);
                        estabaEliminado = lectorCorreo.GetBoolean(1);
                    }
                }

                if (idPorCorreo.HasValue)
                {
                    // Si estaba eliminado (soft-delete), reactivarlo y actualizar nombre_cliente, nombre_contacto, telefono y sector
                    if (estabaEliminado)
                    {
                        using var cmdReactivarCorreo = new NpgsqlCommand(@"
                            UPDATE clientes
                            SET eliminado = FALSE,
                                nombre_cliente = @nombre_cliente,
                                nombre_contacto = @nombre_contacto,
                                telefono = @telefono,
                                sector = @sector
                            WHERE id_cliente = @id_cliente;", conexion);
                        cmdReactivarCorreo.Parameters.AddWithValue("nombre_cliente", nombreClienteAlta);
                        cmdReactivarCorreo.Parameters.AddWithValue("nombre_contacto", nombreContactoAlta);
                        cmdReactivarCorreo.Parameters.AddWithValue("telefono", telefonoLimpio);
                        cmdReactivarCorreo.Parameters.AddWithValue("sector", sectorCliente);
                        cmdReactivarCorreo.Parameters.AddWithValue("id_cliente", idPorCorreo.Value);
                        cmdReactivarCorreo.ExecuteNonQuery();
                        return;
                    }

                    // Si esta activo pero no capturo una empresa distinta, no duplicar y completar datos de contacto
                    if (string.IsNullOrWhiteSpace(empresaLimpia))
                    {
                        using var cmdCompletar = new NpgsqlCommand(@"
                            UPDATE clientes
                            SET nombre_contacto = CASE
                                    WHEN @tiene_contacto_real AND (nombre_contacto IS NULL OR TRIM(nombre_contacto) = '' OR LOWER(TRIM(nombre_contacto)) = 'por definir')
                                    THEN @nombre_contacto
                                    ELSE COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir')
                                END,
                                telefono = COALESCE(NULLIF(telefono, ''), @telefono),
                                sector = CASE WHEN (sector IS NULL OR sector = 'Otro') AND @sector <> 'Otro' THEN @sector ELSE COALESCE(sector, 'Otro') END
                            WHERE id_cliente = @id_cliente;", conexion);
                        cmdCompletar.Parameters.AddWithValue("tiene_contacto_real", tieneContactoReal);
                        cmdCompletar.Parameters.AddWithValue("nombre_contacto", nombreContactoAlta);
                        cmdCompletar.Parameters.AddWithValue("telefono", telefonoLimpio);
                        cmdCompletar.Parameters.AddWithValue("sector", sectorCliente);
                        cmdCompletar.Parameters.AddWithValue("id_cliente", idPorCorreo.Value);
                        cmdCompletar.ExecuteNonQuery();
                        return;
                    }

                    // Si capturo una nueva empresa distinta (ej. SANGRE FRIA con un correo de prueba ya usado):
                    // si el registro anterior no tiene proyectos de venta activos, actualizar su nombre y contacto; si ya tiene proyectos bajo otra razon social, insertar la nueva empresa
                    bool tieneProyectosPrevios;
                    using (var cmdProy = new NpgsqlCommand(@"
                        SELECT 1
                        FROM proyectos_venta
                        WHERE id_cliente = @id_cliente
                          AND NOT COALESCE(eliminado, FALSE)
                        LIMIT 1;", conexion))
                    {
                        cmdProy.Parameters.AddWithValue("id_cliente", idPorCorreo.Value);
                        tieneProyectosPrevios = cmdProy.ExecuteScalar() != null;
                    }

                    if (!tieneProyectosPrevios)
                    {
                        using var cmdActualizarEmpresa = new NpgsqlCommand(@"
                            UPDATE clientes
                            SET eliminado = FALSE,
                                nombre_cliente = @nombre_cliente,
                                nombre_contacto = @nombre_contacto,
                                telefono = @telefono,
                                sector = @sector
                            WHERE id_cliente = @id_cliente;", conexion);
                        cmdActualizarEmpresa.Parameters.AddWithValue("nombre_cliente", nombreClienteAlta);
                        cmdActualizarEmpresa.Parameters.AddWithValue("nombre_contacto", nombreContactoAlta);
                        cmdActualizarEmpresa.Parameters.AddWithValue("telefono", telefonoLimpio);
                        cmdActualizarEmpresa.Parameters.AddWithValue("sector", sectorCliente);
                        cmdActualizarEmpresa.Parameters.AddWithValue("id_cliente", idPorCorreo.Value);
                        cmdActualizarEmpresa.ExecuteNonQuery();
                        return;
                    }
                }

                // C) Si no existe (o es una nueva razon social independiente), insertar en clientes guardando nombre en nombre_contacto y empresa en nombre_cliente
                const string sqlInsertarCliente = @"
                    INSERT INTO clientes (
                        nombre_cliente, nombre_contacto, sector, rfc_cliente, telefono, correo, tiene_descuento, eliminado, fecha_alta
                    )
                    VALUES (
                        @nombre_cliente, @nombre_contacto, @sector, NULL, @telefono, @correo, FALSE, FALSE, NOW()
                    );";

                using var cmdInsertarCliente = new NpgsqlCommand(sqlInsertarCliente, conexion);
                cmdInsertarCliente.Parameters.AddWithValue("nombre_cliente", nombreClienteAlta);
                cmdInsertarCliente.Parameters.AddWithValue("nombre_contacto", nombreContactoAlta);
                cmdInsertarCliente.Parameters.AddWithValue("sector", sectorCliente);
                cmdInsertarCliente.Parameters.AddWithValue("telefono", string.IsNullOrWhiteSpace(telefonoLimpio) ? DBNull.Value : telefonoLimpio);
                cmdInsertarCliente.Parameters.AddWithValue("correo", string.IsNullOrWhiteSpace(correoLimpio) ? DBNull.Value : correoLimpio);
                cmdInsertarCliente.ExecuteNonQuery();
            }
            catch (Exception errorCliente)
            {
                Console.WriteLine($"[SolicitudContactoService] Error al insertar/reactivar cliente '{nombreClienteAlta}' ({correoLimpio}): {errorCliente}");
            }
        }

        // genera el siguiente folio consecutivo LUX-YYYY-NNN y registra/reactiva automaticamente al cliente en la tabla clientes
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

            DateTime ahora = MemebretePdfService.AhoraMexico();

            int idCreado;
            string folioGenerado;

            using (var transaccion = conexion.BeginTransaction())
            {
                (_, folioGenerado) = ProyectoVentaService.ObtenerSiguienteFolioConsecutivoGlobal(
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

                idCreado = (int)comando.ExecuteScalar()!;
                transaccion.Commit();
            }

            // Alta o reactivacion automatica en la tabla clientes (aislada con log en consola para nunca fallar en silencio)
            SincronizarClienteDesdeSolicitud(
                conexion,
                nombreLimpio,
                empresaLimpia,
                correoLimpio,
                telefonoLimpio,
                sectorCliente);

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
                NombreContacto = string.IsNullOrWhiteSpace(solicitud.Nombre) ? null : solicitud.Nombre.Trim(),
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
