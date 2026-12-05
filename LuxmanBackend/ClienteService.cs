using System;
using System.Collections.Generic;
using System.Linq;
using Npgsql;
using Microsoft.Extensions.Configuration;
using LuxmanErp.Models;

namespace LuxmanErp.Services
{
    // servicio para gestionar el directorio real de clientes en postgres con su sector industrial
    public class ClienteService
    {
        private readonly string cadenaConexion;

        public static readonly string[] SectoresValidos =
        {
            "Agroalimentaria",
            "Farmacéutica",
            "Cosmética",
            "Química",
            "Petroquímica",
            "Tratamiento de aguas",
            "Minería",
            "Energía",
            "Construcción Industrial",
            "Otro"
        };

        private static readonly (string Nombre, string Contacto, string Sector)[] ClientesSemilla =
        {
            ("Cosméticos Naturales Ideal SA de CV", "Ing. Minerva Hernández", "Cosmética"),
            ("Farbe SA de CV", "Por definir", "Química")
        };

        public ClienteService(IConfiguration configuracion)
        {
            cadenaConexion = configuracion.GetConnectionString("DefaultConnection")
                ?? configuracion.GetConnectionString("LuxmanDb")
                ?? throw new InvalidOperationException("No se encontro la cadena de conexion en el appsettings.");
        }

        public static string NormalizarSector(string? sector)
        {
            if (string.IsNullOrWhiteSpace(sector)) return "Otro";
            string limpio = sector.Trim();
            if (string.Equals(limpio, "Otros", StringComparison.OrdinalIgnoreCase))
                return "Otro";

            var coincidencia = SectoresValidos.FirstOrDefault(
                s => string.Equals(s, limpio, StringComparison.OrdinalIgnoreCase));
            if (coincidencia != null) return coincidencia;

            if (limpio.Contains("petroquim", StringComparison.OrdinalIgnoreCase) ||
                limpio.Contains("petroquím", StringComparison.OrdinalIgnoreCase))
                return "Petroquímica";

            if (limpio.Contains("aliment", StringComparison.OrdinalIgnoreCase) ||
                limpio.Contains("lact", StringComparison.OrdinalIgnoreCase) ||
                limpio.Contains("láct", StringComparison.OrdinalIgnoreCase) ||
                limpio.Contains("agro", StringComparison.OrdinalIgnoreCase))
                return "Agroalimentaria";

            if (limpio.Contains("farma", StringComparison.OrdinalIgnoreCase))
                return "Farmacéutica";
            if (limpio.Contains("cosmet", StringComparison.OrdinalIgnoreCase) ||
                limpio.Contains("cosmét", StringComparison.OrdinalIgnoreCase))
                return "Cosmética";
            if (limpio.Contains("quim", StringComparison.OrdinalIgnoreCase) ||
                limpio.Contains("quím", StringComparison.OrdinalIgnoreCase))
                return "Química";
            if (limpio.Contains("agua", StringComparison.OrdinalIgnoreCase))
                return "Tratamiento de aguas";
            if (limpio.Contains("miner", StringComparison.OrdinalIgnoreCase))
                return "Minería";
            if (limpio.Contains("energ", StringComparison.OrdinalIgnoreCase))
                return "Energía";
            if (limpio.Contains("construc", StringComparison.OrdinalIgnoreCase))
                return "Construcción Industrial";

            return "Otro";
        }

        // asegura que la tabla clientes y las columnas nombre_contacto / sector existan, y aplica la precarga inicial una sola vez
        public static void AsegurarTablaYSemilla(NpgsqlConnection conexion)
        {
            using (var crear = new NpgsqlCommand(@"
                CREATE TABLE IF NOT EXISTS clientes (
                    id_cliente      SERIAL PRIMARY KEY,
                    nombre_cliente  VARCHAR(150) NOT NULL,
                    nombre_contacto VARCHAR(200) DEFAULT 'Por definir',
                    sector          VARCHAR(60) NOT NULL DEFAULT 'Otro',
                    rfc_cliente     VARCHAR(20),
                    telefono        VARCHAR(30),
                    correo          VARCHAR(150),
                    tiene_descuento BOOLEAN NOT NULL DEFAULT FALSE,
                    eliminado       BOOLEAN NOT NULL DEFAULT FALSE,
                    fecha_alta      TIMESTAMP DEFAULT NOW()
                );

                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS nombre_contacto VARCHAR(200) DEFAULT 'Por definir';
                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS sector VARCHAR(60) DEFAULT 'Otro';
                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS rfc_cliente VARCHAR(20);
                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS telefono VARCHAR(30);
                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS correo VARCHAR(150);
                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS tiene_descuento BOOLEAN NOT NULL DEFAULT FALSE;
                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS eliminado BOOLEAN NOT NULL DEFAULT FALSE;
                ALTER TABLE clientes ADD COLUMN IF NOT EXISTS fecha_alta TIMESTAMP DEFAULT NOW();
                ALTER TABLE clientes ALTER COLUMN telefono TYPE VARCHAR(30);

                UPDATE clientes SET sector = 'Otro' WHERE sector IS NULL OR TRIM(sector) = '';
                UPDATE clientes SET nombre_contacto = 'Por definir' WHERE nombre_contacto IS NULL OR TRIM(nombre_contacto) = '';
                UPDATE clientes SET tiene_descuento = FALSE WHERE tiene_descuento IS NULL;
                UPDATE clientes SET eliminado = FALSE WHERE eliminado IS NULL;

                SELECT setval(
                    pg_get_serial_sequence('clientes', 'id_cliente'),
                    GREATEST(COALESCE((SELECT MAX(id_cliente) FROM clientes), 1), 1),
                    true
                );

                CREATE TABLE IF NOT EXISTS control_semillas (
                    clave          VARCHAR(80) PRIMARY KEY,
                    fecha_aplicada TIMESTAMP DEFAULT NOW()
                );", conexion))
            {
                crear.ExecuteNonQuery();
            }

            bool semillaClientesAplicada;
            using (var verificar = new NpgsqlCommand(
                "SELECT 1 FROM control_semillas WHERE clave = 'clientes_iniciales_luxman_v1' LIMIT 1;", conexion))
            {
                semillaClientesAplicada = verificar.ExecuteScalar() != null;
            }

            if (!semillaClientesAplicada)
            {
                foreach (var (nombreSemilla, contactoSemilla, sectorSemilla) in ClientesSemilla)
                {
                    using var insertarSemilla = new NpgsqlCommand(@"
                        INSERT INTO clientes (nombre_cliente, nombre_contacto, sector)
                        SELECT @nombre_cliente, @nombre_contacto, @sector
                        WHERE NOT EXISTS (
                            SELECT 1 FROM clientes
                            WHERE LOWER(TRIM(nombre_cliente)) = LOWER(TRIM(@nombre_cliente))
                        );", conexion);
                    insertarSemilla.Parameters.AddWithValue("nombre_cliente", nombreSemilla);
                    insertarSemilla.Parameters.AddWithValue("nombre_contacto", contactoSemilla);
                    insertarSemilla.Parameters.AddWithValue("sector", sectorSemilla);
                    insertarSemilla.ExecuteNonQuery();
                }

                using var registrarSemilla = new NpgsqlCommand(@"
                    INSERT INTO control_semillas (clave)
                    VALUES ('clientes_iniciales_luxman_v1')
                    ON CONFLICT (clave) DO NOTHING;", conexion);
                registrarSemilla.ExecuteNonQuery();
            }

            // asigna sector inicial a los clientes semilla preexistentes una sola vez si aun tenian 'Otro'
            bool sectoresSemillaAplicados;
            using (var verificarSec = new NpgsqlCommand(
                "SELECT 1 FROM control_semillas WHERE clave = 'clientes_sectores_v1' LIMIT 1;", conexion))
            {
                sectoresSemillaAplicados = verificarSec.ExecuteScalar() != null;
            }

            if (!sectoresSemillaAplicados)
            {
                using var actualizarSectores = new NpgsqlCommand(@"
                    UPDATE clientes SET sector = 'Cosmética'
                    WHERE LOWER(TRIM(nombre_cliente)) = LOWER('Cosméticos Naturales Ideal SA de CV') AND sector = 'Otro';

                    UPDATE clientes SET sector = 'Química'
                    WHERE LOWER(TRIM(nombre_cliente)) = LOWER('Farbe SA de CV') AND sector = 'Otro';

                    UPDATE clientes SET sector = 'Agroalimentaria'
                    WHERE LOWER(TRIM(nombre_cliente)) LIKE 'lacteos del norte%' AND sector = 'Otro';

                    INSERT INTO control_semillas (clave)
                    VALUES ('clientes_sectores_v1')
                    ON CONFLICT (clave) DO NOTHING;", conexion);
                actualizarSectores.ExecuteNonQuery();
            }

            // asigna persona de contacto inicial en clientes semilla/existentes ('Ing. Minerva Hernandez' para Cosmeticos Naturales y 'Por definir' al resto vacio)
            bool contactosSemillaAplicados;
            using (var verificarContacto = new NpgsqlCommand(
                "SELECT 1 FROM control_semillas WHERE clave = 'clientes_nombre_contacto_v1' LIMIT 1;", conexion))
            {
                contactosSemillaAplicados = verificarContacto.ExecuteScalar() != null;
            }

            if (!contactosSemillaAplicados)
            {
                using var actualizarContactos = new NpgsqlCommand(@"
                    UPDATE clientes
                    SET nombre_contacto = @contacto_minerva
                    WHERE (
                        LOWER(TRIM(nombre_cliente)) = LOWER('Cosméticos Naturales Ideal SA de CV')
                        OR nombre_cliente ILIKE '%Cosméticos Naturales%'
                        OR nombre_cliente ILIKE '%Cosmeticos Naturales%'
                    )
                      AND (
                        nombre_contacto IS NULL
                        OR TRIM(nombre_contacto) = ''
                        OR LOWER(TRIM(nombre_contacto)) = 'por definir'
                      );

                    UPDATE clientes
                    SET nombre_contacto = 'Por definir'
                    WHERE nombre_contacto IS NULL OR TRIM(nombre_contacto) = '';

                    INSERT INTO control_semillas (clave)
                    VALUES ('clientes_nombre_contacto_v1')
                    ON CONFLICT (clave) DO NOTHING;", conexion);
                actualizarContactos.Parameters.AddWithValue("contacto_minerva", "Ing. Minerva Hernández");
                actualizarContactos.ExecuteNonQuery();
            }
        }

        public List<Cliente> Listar()
        {
            var lista = new List<Cliente>();

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTablaYSemilla(conexion);

            using var comando = new NpgsqlCommand(@"
                SELECT id_cliente,
                       nombre_cliente,
                       COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir') AS nombre_contacto,
                       sector,
                       rfc_cliente,
                       telefono,
                       correo,
                       tiene_descuento,
                       fecha_alta
                FROM clientes
                WHERE NOT COALESCE(eliminado, FALSE)
                ORDER BY nombre_cliente ASC;", conexion);

            using var lector = comando.ExecuteReader();
            while (lector.Read())
            {
                lista.Add(Mapear(lector));
            }

            return lista;
        }

        public Cliente Crear(ClienteRequestDTO datos)
        {
            if (string.IsNullOrWhiteSpace(datos.NombreCliente))
                throw new ArgumentException("El nombre del cliente (nombre_cliente) es obligatorio.");

            string nombreLimpio = datos.NombreCliente.Trim();
            if (nombreLimpio.Length > 150)
                throw new ArgumentException("El nombre del cliente no puede exceder 150 caracteres.");

            string? contactoRecibido = string.IsNullOrWhiteSpace(datos.NombreContacto)
                ? null
                : datos.NombreContacto.Trim();
            if (contactoRecibido != null && contactoRecibido.Length > 200)
                throw new ArgumentException("El nombre de contacto no puede exceder 200 caracteres.");

            bool tieneContactoExplicito = contactoRecibido != null
                && !string.Equals(contactoRecibido, "Por definir", StringComparison.OrdinalIgnoreCase);
            string contactoFinal = contactoRecibido ?? "Por definir";

            string sectorLimpio = NormalizarSector(datos.Sector);
            string? rfcLimpio = string.IsNullOrWhiteSpace(datos.RfcCliente) ? null : datos.RfcCliente.Trim().ToUpperInvariant();
            string? telefonoLimpio = string.IsNullOrWhiteSpace(datos.Telefono) ? null : datos.Telefono.Trim();
            string? correoLimpio = string.IsNullOrWhiteSpace(datos.Correo) ? null : datos.Correo.Trim();

            if (rfcLimpio != null && rfcLimpio.Length > 20)
                throw new ArgumentException("El RFC no puede exceder 20 caracteres.");
            if (telefonoLimpio != null && telefonoLimpio.Length > 30)
                throw new ArgumentException("El teléfono no puede exceder 30 caracteres.");
            if (correoLimpio != null && correoLimpio.Length > 150)
                throw new ArgumentException("El correo no puede exceder 150 caracteres.");

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTablaYSemilla(conexion);

            // 1) Si ya existe un cliente con el mismo nombre_cliente, lo reactiva y completa datos faltantes sin duplicar
            int? idPorNombre = null;
            using (var buscarNombre = new NpgsqlCommand(@"
                SELECT id_cliente FROM clientes
                WHERE LOWER(TRIM(nombre_cliente)) = LOWER(TRIM(@nombre_cliente))
                ORDER BY COALESCE(eliminado, FALSE) ASC, id_cliente ASC
                LIMIT 1;", conexion))
            {
                buscarNombre.Parameters.AddWithValue("nombre_cliente", nombreLimpio);
                object? encNombre = buscarNombre.ExecuteScalar();
                if (encNombre != null) idPorNombre = Convert.ToInt32(encNombre);
            }

            if (idPorNombre != null)
            {
                using var completar = new NpgsqlCommand(@"
                    UPDATE clientes
                    SET eliminado = FALSE,
                        nombre_contacto = CASE
                            WHEN @tiene_contacto_explicito THEN @nombre_contacto
                            ELSE COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir')
                        END,
                        sector = CASE WHEN (sector IS NULL OR sector = 'Otro') AND @sector <> 'Otro' THEN @sector ELSE COALESCE(sector, 'Otro') END,
                        rfc_cliente = COALESCE(NULLIF(rfc_cliente, ''), @rfc_cliente),
                        telefono = COALESCE(NULLIF(telefono, ''), @telefono),
                        correo = COALESCE(NULLIF(correo, ''), @correo)
                    WHERE id_cliente = @id_cliente
                    RETURNING id_cliente, nombre_cliente, COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir'), sector, rfc_cliente, telefono, correo, tiene_descuento, fecha_alta;", conexion);
                completar.Parameters.AddWithValue("id_cliente", idPorNombre.Value);
                completar.Parameters.AddWithValue("tiene_contacto_explicito", tieneContactoExplicito);
                completar.Parameters.AddWithValue("nombre_contacto", contactoFinal);
                completar.Parameters.AddWithValue("sector", sectorLimpio);
                completar.Parameters.AddWithValue("rfc_cliente", (object?)rfcLimpio ?? DBNull.Value);
                completar.Parameters.AddWithValue("telefono", (object?)telefonoLimpio ?? DBNull.Value);
                completar.Parameters.AddWithValue("correo", (object?)correoLimpio ?? DBNull.Value);

                using var lectorAct = completar.ExecuteReader();
                lectorAct.Read();
                return Mapear(lectorAct);
            }

            // 2) Si existe un cliente eliminado (soft-delete) con el mismo correo, lo reactiva y actualiza sus datos
            if (!string.IsNullOrWhiteSpace(correoLimpio))
            {
                int? idEliminadoCorreo = null;
                using (var buscarCorreoEliminado = new NpgsqlCommand(@"
                    SELECT id_cliente FROM clientes
                    WHERE correo IS NOT NULL
                      AND LOWER(TRIM(correo)) = LOWER(TRIM(@correo))
                      AND COALESCE(eliminado, FALSE) = TRUE
                    ORDER BY id_cliente DESC
                    LIMIT 1;", conexion))
                {
                    buscarCorreoEliminado.Parameters.AddWithValue("correo", correoLimpio);
                    object? encElim = buscarCorreoEliminado.ExecuteScalar();
                    if (encElim != null) idEliminadoCorreo = Convert.ToInt32(encElim);
                }

                if (idEliminadoCorreo != null)
                {
                    using var reactivar = new NpgsqlCommand(@"
                        UPDATE clientes
                        SET eliminado = FALSE,
                            nombre_cliente = @nombre_cliente,
                            nombre_contacto = @nombre_contacto,
                            sector = @sector,
                            rfc_cliente = COALESCE(@rfc_cliente, rfc_cliente),
                            telefono = COALESCE(@telefono, telefono),
                            correo = @correo
                        WHERE id_cliente = @id_cliente
                        RETURNING id_cliente, nombre_cliente, COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir'), sector, rfc_cliente, telefono, correo, tiene_descuento, fecha_alta;", conexion);
                    reactivar.Parameters.AddWithValue("id_cliente", idEliminadoCorreo.Value);
                    reactivar.Parameters.AddWithValue("nombre_cliente", nombreLimpio);
                    reactivar.Parameters.AddWithValue("nombre_contacto", contactoFinal);
                    reactivar.Parameters.AddWithValue("sector", sectorLimpio);
                    reactivar.Parameters.AddWithValue("rfc_cliente", (object?)rfcLimpio ?? DBNull.Value);
                    reactivar.Parameters.AddWithValue("telefono", (object?)telefonoLimpio ?? DBNull.Value);
                    reactivar.Parameters.AddWithValue("correo", correoLimpio);

                    using var lectorReact = reactivar.ExecuteReader();
                    lectorReact.Read();
                    return Mapear(lectorReact);
                }
            }

            using var insertar = new NpgsqlCommand(@"
                INSERT INTO clientes (nombre_cliente, nombre_contacto, sector, rfc_cliente, telefono, correo, tiene_descuento, eliminado, fecha_alta)
                VALUES (@nombre_cliente, @nombre_contacto, @sector, @rfc_cliente, @telefono, @correo, FALSE, FALSE, NOW())
                RETURNING id_cliente, nombre_cliente, COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir'), sector, rfc_cliente, telefono, correo, tiene_descuento, fecha_alta;", conexion);

            insertar.Parameters.AddWithValue("nombre_cliente", nombreLimpio);
            insertar.Parameters.AddWithValue("nombre_contacto", contactoFinal);
            insertar.Parameters.AddWithValue("sector", sectorLimpio);
            insertar.Parameters.AddWithValue("rfc_cliente", (object?)rfcLimpio ?? DBNull.Value);
            insertar.Parameters.AddWithValue("telefono", (object?)telefonoLimpio ?? DBNull.Value);
            insertar.Parameters.AddWithValue("correo", (object?)correoLimpio ?? DBNull.Value);

            using var lector = insertar.ExecuteReader();
            lector.Read();
            return Mapear(lector);
        }

        public Cliente? Actualizar(int id_cliente, ClienteRequestDTO datos)
        {
            if (string.IsNullOrWhiteSpace(datos.NombreCliente))
                throw new ArgumentException("El nombre del cliente (nombre_cliente) es obligatorio.");

            string nombreLimpio = datos.NombreCliente.Trim();
            if (nombreLimpio.Length > 150)
                throw new ArgumentException("El nombre del cliente no puede exceder 150 caracteres.");

            string contactoFinal = string.IsNullOrWhiteSpace(datos.NombreContacto)
                ? "Por definir"
                : datos.NombreContacto.Trim();
            if (contactoFinal.Length > 200)
                throw new ArgumentException("El nombre de contacto no puede exceder 200 caracteres.");

            string sectorLimpio = NormalizarSector(datos.Sector);
            string? rfcLimpio = string.IsNullOrWhiteSpace(datos.RfcCliente) ? null : datos.RfcCliente.Trim().ToUpperInvariant();
            string? telefonoLimpio = string.IsNullOrWhiteSpace(datos.Telefono) ? null : datos.Telefono.Trim();
            string? correoLimpio = string.IsNullOrWhiteSpace(datos.Correo) ? null : datos.Correo.Trim();

            if (rfcLimpio != null && rfcLimpio.Length > 20)
                throw new ArgumentException("El RFC no puede exceder 20 caracteres.");
            if (telefonoLimpio != null && telefonoLimpio.Length > 30)
                throw new ArgumentException("El teléfono no puede exceder 30 caracteres.");
            if (correoLimpio != null && correoLimpio.Length > 150)
                throw new ArgumentException("El correo no puede exceder 150 caracteres.");

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTablaYSemilla(conexion);

            using var actualizar = new NpgsqlCommand(@"
                UPDATE clientes
                SET nombre_cliente = @nombre_cliente,
                    nombre_contacto = @nombre_contacto,
                    sector = @sector,
                    rfc_cliente = @rfc_cliente,
                    telefono = @telefono,
                    correo = @correo
                WHERE id_cliente = @id_cliente
                RETURNING id_cliente, nombre_cliente, COALESCE(NULLIF(TRIM(nombre_contacto), ''), 'Por definir'), sector, rfc_cliente, telefono, correo, tiene_descuento, fecha_alta;", conexion);

            actualizar.Parameters.AddWithValue("id_cliente", id_cliente);
            actualizar.Parameters.AddWithValue("nombre_cliente", nombreLimpio);
            actualizar.Parameters.AddWithValue("nombre_contacto", contactoFinal);
            actualizar.Parameters.AddWithValue("sector", sectorLimpio);
            actualizar.Parameters.AddWithValue("rfc_cliente", (object?)rfcLimpio ?? DBNull.Value);
            actualizar.Parameters.AddWithValue("telefono", (object?)telefonoLimpio ?? DBNull.Value);
            actualizar.Parameters.AddWithValue("correo", (object?)correoLimpio ?? DBNull.Value);

            using var lector = actualizar.ExecuteReader();
            return lector.Read() ? Mapear(lector) : null;
        }

        // aplica borrado logico (eliminado = TRUE) para poder reactivar al cliente si vuelve a cotizar y sin romper historicos
        public bool Eliminar(int id_cliente)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTablaYSemilla(conexion);

            using var eliminar = new NpgsqlCommand(@"
                UPDATE clientes
                SET eliminado = TRUE
                WHERE id_cliente = @id_cliente
                  AND NOT COALESCE(eliminado, FALSE);", conexion);
            eliminar.Parameters.AddWithValue("id_cliente", id_cliente);
            return eliminar.ExecuteNonQuery() > 0;
        }

        private static Cliente Mapear(NpgsqlDataReader lector)
        {
            return new Cliente
            {
                IdCliente = lector.GetInt32(0),
                NombreCliente = lector.GetString(1),
                NombreContacto = lector.IsDBNull(2) || string.IsNullOrWhiteSpace(lector.GetString(2))
                    ? "Por definir"
                    : lector.GetString(2),
                Sector = lector.IsDBNull(3) ? "Otro" : lector.GetString(3),
                RfcCliente = lector.IsDBNull(4) ? null : lector.GetString(4),
                Telefono = lector.IsDBNull(5) ? null : lector.GetString(5),
                Correo = lector.IsDBNull(6) ? null : lector.GetString(6),
                TieneDescuento = !lector.IsDBNull(7) && lector.GetBoolean(7),
                FechaAlta = lector.IsDBNull(8) ? DateTime.Now : lector.GetDateTime(8)
            };
        }
    }
}
