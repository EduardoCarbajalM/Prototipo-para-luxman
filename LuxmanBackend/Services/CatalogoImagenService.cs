using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace LuxmanErp.Services
{
    public class CatalogoImagenDTO
    {
        [JsonPropertyName("id_imagen")]
        public int IdImagen { get; set; }

        [JsonPropertyName("sector")]
        public string Sector { get; set; } = "";

        [JsonPropertyName("categoria_equipo")]
        public string CategoriaEquipo { get; set; } = "";

        [JsonPropertyName("orden")]
        public int Orden { get; set; }

        [JsonPropertyName("url_imagen")]
        public string UrlImagen { get; set; } = "";
    }

    // gestiona las fotografias del catalogo agrupadas por los 4 sectores oficiales en volumen persistente
    public class CatalogoImagenService
    {
        public const long TamanoMaximoBytes = 12L * 1024L * 1024L; // 12 MB

        public static readonly string[] SectoresOficiales =
        {
            "Agroalimentaria",
            "Farmacéutica",
            "Cosmética",
            "Química"
        };

        public static readonly string[] CategoriasShowcase =
        {
            "Marmitas Industriales",
            "Reactores Químicos",
            "Mezcladoras de Doble Listón",
            "Tanques de Proceso y Almacén",
            "Tanques Enchaquetados",
            "Agitadores Industriales"
        };

        private record SemillaCatalogo(int NumeroArchivoOriginal, string Sector, string CategoriaEquipo, int Orden);

        // mapeo exacto de las 20 fotografias originales conservando las 6 categorias del carrusel y agrupadas en los 4 sectores
        private static readonly SemillaCatalogo[] SemillasIniciales =
        {
            // Marmitas Industriales (1, 11, 16)
            new(1,  "Agroalimentaria", "Marmitas Industriales",        1),
            new(11, "Agroalimentaria", "Marmitas Industriales",        2),
            new(16, "Cosmética",       "Marmitas Industriales",        3),

            // Reactores Químicos (12, 18, 19)
            new(12, "Química",         "Reactores Químicos",           4),
            new(18, "Química",         "Reactores Químicos",           5),
            new(19, "Química",         "Reactores Químicos",           6),

            // Mezcladoras de Doble Listón (7, 13, 14, 15, 17)
            new(7,  "Agroalimentaria", "Mezcladoras de Doble Listón",  7),
            new(13, "Agroalimentaria", "Mezcladoras de Doble Listón",  8),
            new(14, "Agroalimentaria", "Mezcladoras de Doble Listón",  9),
            new(15, "Agroalimentaria", "Mezcladoras de Doble Listón", 10),
            new(17, "Farmacéutica",    "Mezcladoras de Doble Listón", 11),

            // Tanques de Proceso y Almacén (3, 4, 5, 6)
            new(3,  "Farmacéutica",    "Tanques de Proceso y Almacén", 12),
            new(4,  "Farmacéutica",    "Tanques de Proceso y Almacén", 13),
            new(5,  "Farmacéutica",    "Tanques de Proceso y Almacén", 14),
            new(6,  "Farmacéutica",    "Tanques de Proceso y Almacén", 15),

            // Tanques Enchaquetados (20)
            new(20, "Cosmética",       "Tanques Enchaquetados",        16),

            // Agitadores Industriales (2, 8, 9, 10)
            new(2,  "Cosmética",       "Agitadores Industriales",      17),
            new(8,  "Cosmética",       "Agitadores Industriales",      18),
            new(9,  "Química",         "Agitadores Industriales",      19),
            new(10, "Química",         "Agitadores Industriales",      20)
        };

        private readonly string cadenaConexion;
        private readonly string rutaAlmacenamiento;

        public CatalogoImagenService(IConfiguration configuracion)
        {
            cadenaConexion = configuracion.GetConnectionString("DefaultConnection")
                ?? configuracion.GetConnectionString("LuxmanDb")
                ?? throw new InvalidOperationException("No se encontro la cadena de conexion en el appsettings.");

            string? rutaEnv = Environment.GetEnvironmentVariable("CATALOGO_STORAGE_PATH");
            string? rutaConf = !string.IsNullOrWhiteSpace(rutaEnv) ? rutaEnv.Trim() : configuracion["CATALOGO_STORAGE_PATH"]?.Trim();

            rutaAlmacenamiento = !string.IsNullOrWhiteSpace(rutaConf)
                ? Path.GetFullPath(rutaConf)
                : Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "catalogo_imagenes"));

            Directory.CreateDirectory(rutaAlmacenamiento);
        }

        public static string CategoriaPorDefectoParaSector(string sector) => sector switch
        {
            "Agroalimentaria" => "Marmitas Industriales",
            "Farmacéutica" => "Tanques de Proceso y Almacén",
            "Cosmética" => "Tanques Enchaquetados",
            "Química" => "Reactores Químicos",
            _ => "Tanques de Proceso y Almacén"
        };

        public static string? NormalizarSectorOficial(string? sector)
        {
            if (string.IsNullOrWhiteSpace(sector)) return null;
            string limpio = sector.Trim();
            return SectoresOficiales.FirstOrDefault(
                s => string.Equals(s, limpio, StringComparison.OrdinalIgnoreCase));
        }

        public static string NormalizarCategoriaEquipo(string? categoria, string sectorOficial)
        {
            if (!string.IsNullOrWhiteSpace(categoria))
            {
                string limpia = categoria.Trim();
                var coincidencia = CategoriasShowcase.FirstOrDefault(
                    c => string.Equals(c, limpia, StringComparison.OrdinalIgnoreCase));
                if (coincidencia != null) return coincidencia;
            }
            return CategoriaPorDefectoParaSector(sectorOficial);
        }

        private static string? BuscarCarpetaSemillas()
        {
            string[] candidatas =
            {
                Path.Combine(AppContext.BaseDirectory, "Assets", "CatalogoInicial"),
                Path.Combine(Directory.GetCurrentDirectory(), "Assets", "CatalogoInicial"),
                Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "luxman-frontend", "public", "img", "equipos"))
            };

            return candidatas.FirstOrDefault(Directory.Exists);
        }

        public static void AsegurarTabla(NpgsqlConnection conexion)
        {
            ConfiguracionSistemaService.AsegurarTabla(conexion);

            using var cmd = new NpgsqlCommand(@"
                CREATE TABLE IF NOT EXISTS catalogo_imagenes (
                    id_imagen           SERIAL PRIMARY KEY,
                    sector              VARCHAR(60) NOT NULL CHECK (sector IN ('Agroalimentaria', 'Farmacéutica', 'Cosmética', 'Química')),
                    categoria_equipo    VARCHAR(100) NOT NULL,
                    archivo_fisico      VARCHAR(200) NOT NULL,
                    mime_type           VARCHAR(60) NOT NULL DEFAULT 'image/jpeg',
                    orden               INTEGER NOT NULL DEFAULT 1,
                    fecha_creacion      TIMESTAMP NOT NULL DEFAULT NOW(),
                    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
                );

                CREATE INDEX IF NOT EXISTS idx_catalogo_imagenes_sector ON catalogo_imagenes(sector, orden, id_imagen);", conexion);
            cmd.ExecuteNonQuery();
        }

        public void AsegurarInicializacion()
        {
            Directory.CreateDirectory(rutaAlmacenamiento);

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            string? carpetaSemillas = BuscarCarpetaSemillas();

            bool yaInicializado;
            using (var cmdFlag = new NpgsqlCommand(
                "SELECT valor FROM configuracion_sistema WHERE clave = @clave;", conexion))
            {
                cmdFlag.Parameters.AddWithValue("clave", ConfiguracionSistemaService.ClaveCatalogoInicializado);
                yaInicializado = string.Equals(cmdFlag.ExecuteScalar() as string, "true", StringComparison.OrdinalIgnoreCase);
            }

            long conteoActual;
            using (var cmdConteo = new NpgsqlCommand("SELECT COUNT(*) FROM catalogo_imagenes;", conexion))
            {
                conteoActual = (long)cmdConteo.ExecuteScalar()!;
            }

            if (!yaInicializado && conteoActual == 0 && carpetaSemillas != null)
            {
                using var transaccion = conexion.BeginTransaction();
                DateTime ahora = MemebretePdfService.AhoraMexico();

                foreach (var item in SemillasIniciales)
                {
                    string rutaOrigen = Path.Combine(carpetaSemillas, $"{item.NumeroArchivoOriginal}.jpg");
                    if (!File.Exists(rutaOrigen)) continue;

                    string nombreInterno = $"seed_{item.NumeroArchivoOriginal:D2}.jpg";
                    string rutaDestino = Path.Combine(rutaAlmacenamiento, nombreInterno);
                    if (!File.Exists(rutaDestino))
                    {
                        File.Copy(rutaOrigen, rutaDestino, overwrite: false);
                    }

                    using var cmdInsert = new NpgsqlCommand(@"
                        INSERT INTO catalogo_imagenes (
                            sector, categoria_equipo, archivo_fisico, mime_type, orden, fecha_creacion, fecha_actualizacion
                        )
                        VALUES (
                            @sector, @categoria_equipo, @archivo_fisico, 'image/jpeg', @orden, @ahora, @ahora
                        );", conexion, transaccion);

                    cmdInsert.Parameters.AddWithValue("sector", item.Sector);
                    cmdInsert.Parameters.AddWithValue("categoria_equipo", item.CategoriaEquipo);
                    cmdInsert.Parameters.AddWithValue("archivo_fisico", nombreInterno);
                    cmdInsert.Parameters.AddWithValue("orden", item.Orden);
                    cmdInsert.Parameters.AddWithValue("ahora", ahora);
                    cmdInsert.ExecuteNonQuery();
                }

                using (var cmdMarcar = new NpgsqlCommand(@"
                    INSERT INTO configuracion_sistema (clave, valor, fecha_actualizacion)
                    VALUES (@clave, 'true', @ahora)
                    ON CONFLICT (clave) DO UPDATE SET valor = 'true', fecha_actualizacion = EXCLUDED.fecha_actualizacion;",
                    conexion, transaccion))
                {
                    cmdMarcar.Parameters.AddWithValue("clave", ConfiguracionSistemaService.ClaveCatalogoInicializado);
                    cmdMarcar.Parameters.AddWithValue("ahora", ahora);
                    cmdMarcar.ExecuteNonQuery();
                }

                transaccion.Commit();
                return;
            }

            // si la BD ya tenia semillas registradas pero el volumen se recreo limpio, restaura las semillas faltantes
            if (carpetaSemillas != null && conteoActual > 0)
            {
                var archivosActuales = new List<string>();
                using (var cmdArchivos = new NpgsqlCommand("SELECT archivo_fisico FROM catalogo_imagenes;", conexion))
                using (var lector = cmdArchivos.ExecuteReader())
                {
                    while (lector.Read())
                    {
                        archivosActuales.Add(lector.GetString(0));
                    }
                }

                foreach (string nombreArchivo in archivosActuales)
                {
                    if (!nombreArchivo.StartsWith("seed_", StringComparison.OrdinalIgnoreCase)) continue;
                    string rutaDestino = Path.Combine(rutaAlmacenamiento, Path.GetFileName(nombreArchivo));
                    if (File.Exists(rutaDestino)) continue;

                    string digitos = new string(nombreArchivo.Where(char.IsDigit).ToArray());
                    if (int.TryParse(digitos, out int numOriginal))
                    {
                        string rutaOrigen = Path.Combine(carpetaSemillas, $"{numOriginal}.jpg");
                        if (File.Exists(rutaOrigen))
                        {
                            File.Copy(rutaOrigen, rutaDestino, overwrite: false);
                        }
                    }
                }
            }
        }

        private static string ConstruirUrlPublica(int idImagen, DateTime fechaActualizacion)
        {
            long version = fechaActualizacion.Ticks / TimeSpan.TicksPerMillisecond;
            return $"/api/catalogo/imagen/{idImagen}?v={version}";
        }

        public List<CatalogoImagenDTO> Listar(string? sectorFiltro = null)
        {
            var lista = new List<CatalogoImagenDTO>();

            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            string? sectorNorm = NormalizarSectorOficial(sectorFiltro);
            string whereSql = sectorNorm != null ? "WHERE sector = @sector" : "";

            using var cmd = new NpgsqlCommand($@"
                SELECT id_imagen, sector, categoria_equipo, orden, fecha_actualizacion
                FROM catalogo_imagenes
                {whereSql}
                ORDER BY orden ASC, id_imagen ASC;", conexion);

            if (sectorNorm != null)
            {
                cmd.Parameters.AddWithValue("sector", sectorNorm);
            }

            using var lector = cmd.ExecuteReader();
            while (lector.Read())
            {
                int idImg = lector.GetInt32(0);
                DateTime fechaAct = lector.GetDateTime(4);
                lista.Add(new CatalogoImagenDTO
                {
                    IdImagen = idImg,
                    Sector = lector.GetString(1),
                    CategoriaEquipo = lector.GetString(2),
                    Orden = lector.GetInt32(3),
                    UrlImagen = ConstruirUrlPublica(idImg, fechaAct)
                });
            }

            return lista;
        }

        public (string RutaCompleta, string MimeType)? ObtenerArchivoFisico(int idImagen)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var cmd = new NpgsqlCommand(@"
                SELECT archivo_fisico, mime_type
                FROM catalogo_imagenes
                WHERE id_imagen = @id;", conexion);
            cmd.Parameters.AddWithValue("id", idImagen);

            using var lector = cmd.ExecuteReader();
            if (!lector.Read()) return null;

            string nombreSeguro = Path.GetFileName(lector.GetString(0));
            string mime = lector.GetString(1);
            string ruta = Path.Combine(rutaAlmacenamiento, nombreSeguro);

            if (!File.Exists(ruta)) return null;
            return (ruta, string.IsNullOrWhiteSpace(mime) ? "image/jpeg" : mime);
        }

        private static (string Extension, string MimeType) ValidarCabeceraImagen(byte[] cabecera)
        {
            // JPEG: FF D8 FF
            if (cabecera.Length >= 3 && cabecera[0] == 0xFF && cabecera[1] == 0xD8 && cabecera[2] == 0xFF)
                return (".jpg", "image/jpeg");

            // PNG: 89 50 4E 47 0D 0A 1A 0A
            if (cabecera.Length >= 8 &&
                cabecera[0] == 0x89 && cabecera[1] == 0x50 && cabecera[2] == 0x4E && cabecera[3] == 0x47)
                return (".png", "image/png");

            // WEBP: RIFF....WEBP
            if (cabecera.Length >= 12 &&
                cabecera[0] == 0x52 && cabecera[1] == 0x49 && cabecera[2] == 0x46 && cabecera[3] == 0x46 &&
                cabecera[8] == 0x57 && cabecera[9] == 0x45 && cabecera[10] == 0x42 && cabecera[11] == 0x50)
                return (".webp", "image/webp");

            // GIF: GIF87a / GIF89a
            if (cabecera.Length >= 6 &&
                cabecera[0] == 0x47 && cabecera[1] == 0x49 && cabecera[2] == 0x46 && cabecera[3] == 0x38)
                return (".gif", "image/gif");

            throw new ArgumentException("Formato de imagen no válido. Sube una fotografía en formato JPG, PNG o WebP.");
        }

        private async Task<(string NombreInterno, string MimeType)> GuardarArchivoValidadoAsync(IFormFile? archivo)
        {
            if (archivo == null || archivo.Length <= 0)
                throw new ArgumentException("Selecciona una imagen válida para continuar.");

            if (archivo.Length > TamanoMaximoBytes)
                throw new ArgumentException("La imagen supera el tamaño máximo permitido de 12 MB.");

            Directory.CreateDirectory(rutaAlmacenamiento);

            byte[] cabecera = new byte[16];
            await using (var flujoLectura = archivo.OpenReadStream())
            {
                int leidos = await flujoLectura.ReadAsync(cabecera.AsMemory(0, cabecera.Length));
                if (leidos < 4)
                    throw new ArgumentException("El archivo de imagen está vacío o dañado.");
            }

            var (extension, mimeType) = ValidarCabeceraImagen(cabecera);
            string nombreInterno = $"cat_{Guid.NewGuid():N}{extension}";
            string rutaCompleta = Path.Combine(rutaAlmacenamiento, nombreInterno);

            await using (var flujoSalida = new FileStream(rutaCompleta, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                await archivo.CopyToAsync(flujoSalida);
            }

            return (nombreInterno, mimeType);
        }

        public async Task<CatalogoImagenDTO> SubirNuevaAsync(string? sector, string? categoriaEquipo, IFormFile? archivo)
        {
            string? sectorOficial = NormalizarSectorOficial(sector);
            if (sectorOficial == null)
                throw new ArgumentException("Selecciona uno de los 4 sectores oficiales (Agroalimentaria, Farmacéutica, Cosmética o Química).");

            string categoriaFinal = NormalizarCategoriaEquipo(categoriaEquipo, sectorOficial);
            var (nombreInterno, mimeType) = await GuardarArchivoValidadoAsync(archivo);

            try
            {
                using var conexion = new NpgsqlConnection(cadenaConexion);
                conexion.Open();
                AsegurarTabla(conexion);

                int siguienteOrden;
                using (var cmdOrden = new NpgsqlCommand("SELECT COALESCE(MAX(orden), 0) + 1 FROM catalogo_imagenes;", conexion))
                {
                    siguienteOrden = Convert.ToInt32(cmdOrden.ExecuteScalar());
                }

                DateTime ahora = MemebretePdfService.AhoraMexico();

                using var cmd = new NpgsqlCommand(@"
                    INSERT INTO catalogo_imagenes (
                        sector, categoria_equipo, archivo_fisico, mime_type, orden, fecha_creacion, fecha_actualizacion
                    )
                    VALUES (
                        @sector, @categoria_equipo, @archivo_fisico, @mime_type, @orden, @ahora, @ahora
                    )
                    RETURNING id_imagen;", conexion);

                cmd.Parameters.AddWithValue("sector", sectorOficial);
                cmd.Parameters.AddWithValue("categoria_equipo", categoriaFinal);
                cmd.Parameters.AddWithValue("archivo_fisico", nombreInterno);
                cmd.Parameters.AddWithValue("mime_type", mimeType);
                cmd.Parameters.AddWithValue("orden", siguienteOrden);
                cmd.Parameters.AddWithValue("ahora", ahora);

                int nuevoId = (int)cmd.ExecuteScalar()!;

                return new CatalogoImagenDTO
                {
                    IdImagen = nuevoId,
                    Sector = sectorOficial,
                    CategoriaEquipo = categoriaFinal,
                    Orden = siguienteOrden,
                    UrlImagen = ConstruirUrlPublica(nuevoId, ahora)
                };
            }
            catch
            {
                EliminarArchivoSilencioso(nombreInterno);
                throw;
            }
        }

        public async Task<CatalogoImagenDTO?> ReemplazarAsync(int idImagen, IFormFile? archivo)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            string? archivoAnterior = null;
            string sector = "";
            string categoria = "";
            int orden = 1;

            using (var cmdBuscar = new NpgsqlCommand(@"
                SELECT archivo_fisico, sector, categoria_equipo, orden
                FROM catalogo_imagenes
                WHERE id_imagen = @id;", conexion))
            {
                cmdBuscar.Parameters.AddWithValue("id", idImagen);
                using var lector = cmdBuscar.ExecuteReader();
                if (!lector.Read()) return null;

                archivoAnterior = lector.GetString(0);
                sector = lector.GetString(1);
                categoria = lector.GetString(2);
                orden = lector.GetInt32(3);
            }

            var (nuevoArchivo, nuevoMime) = await GuardarArchivoValidadoAsync(archivo);

            try
            {
                DateTime ahora = MemebretePdfService.AhoraMexico();

                using var cmdActualizar = new NpgsqlCommand(@"
                    UPDATE catalogo_imagenes
                    SET archivo_fisico = @archivo,
                        mime_type = @mime,
                        fecha_actualizacion = @ahora
                    WHERE id_imagen = @id;", conexion);

                cmdActualizar.Parameters.AddWithValue("archivo", nuevoArchivo);
                cmdActualizar.Parameters.AddWithValue("mime", nuevoMime);
                cmdActualizar.Parameters.AddWithValue("ahora", ahora);
                cmdActualizar.Parameters.AddWithValue("id", idImagen);
                cmdActualizar.ExecuteNonQuery();

                if (!string.IsNullOrWhiteSpace(archivoAnterior) && !string.Equals(archivoAnterior, nuevoArchivo, StringComparison.Ordinal))
                {
                    EliminarArchivoSilencioso(archivoAnterior);
                }

                return new CatalogoImagenDTO
                {
                    IdImagen = idImagen,
                    Sector = sector,
                    CategoriaEquipo = categoria,
                    Orden = orden,
                    UrlImagen = ConstruirUrlPublica(idImagen, ahora)
                };
            }
            catch
            {
                EliminarArchivoSilencioso(nuevoArchivo);
                throw;
            }
        }

        public (bool Eliminado, string Sector, string CategoriaEquipo) Eliminar(int idImagen)
        {
            using var conexion = new NpgsqlConnection(cadenaConexion);
            conexion.Open();
            AsegurarTabla(conexion);

            using var cmd = new NpgsqlCommand(@"
                DELETE FROM catalogo_imagenes
                WHERE id_imagen = @id
                RETURNING archivo_fisico, sector, categoria_equipo;", conexion);
            cmd.Parameters.AddWithValue("id", idImagen);

            using var lector = cmd.ExecuteReader();
            if (!lector.Read())
                return (false, "", "");

            string archivo = lector.GetString(0);
            string sector = lector.GetString(1);
            string categoria = lector.GetString(2);
            lector.Close();

            EliminarArchivoSilencioso(archivo);
            return (true, sector, categoria);
        }

        private void EliminarArchivoSilencioso(string nombreArchivo)
        {
            try
            {
                string seguro = Path.GetFileName(nombreArchivo);
                if (string.IsNullOrWhiteSpace(seguro)) return;
                string ruta = Path.Combine(rutaAlmacenamiento, seguro);
                if (File.Exists(ruta))
                {
                    File.Delete(ruta);
                }
            }
            catch (Exception err)
            {
                Console.WriteLine("[Catalogo Aviso] No se pudo borrar archivo fisico anterior: " + err.Message);
            }
        }
    }
}
