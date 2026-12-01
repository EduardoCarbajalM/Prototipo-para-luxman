using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net.Security;
using System.Net.Sockets;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using MongoDB.Bson;
using MongoDB.Driver;
using Npgsql;
using LuxmanErp.Models;

namespace LuxmanErp.Services
{
    public class EstadoComponenteSaludDTO
    {
        [JsonPropertyName("servicio")]
        public string Servicio { get; set; } = "";

        [JsonPropertyName("operativo")]
        public bool Operativo { get; set; }

        [JsonPropertyName("estado")]
        public string Estado { get; set; } = "";

        [JsonPropertyName("detalle")]
        public string Detalle { get; set; } = "";

        [JsonPropertyName("latencia_ms")]
        public long LatenciaMs { get; set; }
    }

    public class RespuestaSaludSistemaDTO
    {
        [JsonPropertyName("fecha_verificacion")]
        public DateTime FechaVerificacion { get; set; }

        [JsonPropertyName("postgresql")]
        public EstadoComponenteSaludDTO Postgresql { get; set; } = new();

        [JsonPropertyName("mongodb")]
        public EstadoComponenteSaludDTO Mongodb { get; set; } = new();

        [JsonPropertyName("smtp")]
        public EstadoComponenteSaludDTO Smtp { get; set; } = new();
    }

    public class ResumenConteoRespaldoDTO
    {
        [JsonPropertyName("total_clientes")]
        public int TotalClientes { get; set; }

        [JsonPropertyName("total_proyectos_venta")]
        public int TotalProyectosVenta { get; set; }

        [JsonPropertyName("total_solicitudes_contacto")]
        public int TotalSolicitudesContacto { get; set; }
    }

    public class PaqueteRespaldoSistemaDTO
    {
        [JsonPropertyName("sistema")]
        public string Sistema { get; set; } = "Equipos Inoxidables Luxman — ERP & Portal Corporativo";

        [JsonPropertyName("fecha_generacion")]
        public DateTime FechaGeneracion { get; set; }

        [JsonPropertyName("resumen")]
        public ResumenConteoRespaldoDTO Resumen { get; set; } = new();

        [JsonPropertyName("clientes")]
        public List<Cliente> Clientes { get; set; } = new();

        [JsonPropertyName("proyectos_venta")]
        public List<ProyectoVenta> ProyectosVenta { get; set; } = new();

        [JsonPropertyName("solicitudes_contacto")]
        public List<SolicitudContacto> SolicitudesContacto { get; set; } = new();
    }

    // verifica en vivo PostgreSQL, MongoDB y SMTP, y genera respaldos completos en formato JSON
    public class SaludRespaldoService
    {
        private readonly IConfiguration configuracion;
        private readonly string cadenaPostgres;
        private readonly string cadenaMongo;
        private readonly string nombreBdMongo;
        private readonly ClienteService clienteService;
        private readonly ProyectoVentaService proyectoVentaService;
        private readonly SolicitudContactoService solicitudContactoService;

        public SaludRespaldoService(
            IConfiguration configuracion,
            ClienteService clienteService,
            ProyectoVentaService proyectoVentaService,
            SolicitudContactoService solicitudContactoService)
        {
            this.configuracion = configuracion;
            this.clienteService = clienteService;
            this.proyectoVentaService = proyectoVentaService;
            this.solicitudContactoService = solicitudContactoService;

            cadenaPostgres = configuracion.GetConnectionString("DefaultConnection")
                ?? configuracion.GetConnectionString("LuxmanDb")
                ?? throw new InvalidOperationException("No se encontro la cadena de conexion de PostgreSQL.");

            cadenaMongo = configuracion.GetConnectionString("MongoDb") ?? "mongodb://localhost:27017";
            nombreBdMongo = configuracion["Mongo:Database"] ?? "luxman";
        }

        private string? LeerVariable(string clave)
        {
            string? valorEnv = Environment.GetEnvironmentVariable(clave);
            if (!string.IsNullOrWhiteSpace(valorEnv)) return valorEnv.Trim();
            string? valorConf = configuracion[clave];
            return string.IsNullOrWhiteSpace(valorConf) ? null : valorConf.Trim();
        }

        public async Task<RespuestaSaludSistemaDTO> VerificarSaludAsync()
        {
            var tareaPostgres = VerificarPostgresAsync();
            var tareaMongo = VerificarMongoAsync();
            var tareaSmtp = VerificarSmtpAsync();

            await Task.WhenAll(tareaPostgres, tareaMongo, tareaSmtp);

            return new RespuestaSaludSistemaDTO
            {
                FechaVerificacion = MemebretePdfService.AhoraMexico(),
                Postgresql = tareaPostgres.Result,
                Mongodb = tareaMongo.Result,
                Smtp = tareaSmtp.Result
            };
        }

        private async Task<EstadoComponenteSaludDTO> VerificarPostgresAsync()
        {
            var reloj = Stopwatch.StartNew();
            try
            {
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
                await using var conexion = new NpgsqlConnection(cadenaPostgres);
                await conexion.OpenAsync(cts.Token);

                await using var cmd = new NpgsqlCommand("SELECT COUNT(*) FROM proyectos_venta WHERE NOT COALESCE(eliminado, FALSE);", conexion);
                long proyectosActivos = Convert.ToInt64(await cmd.ExecuteScalarAsync(cts.Token));
                reloj.Stop();

                return new EstadoComponenteSaludDTO
                {
                    Servicio = "PostgreSQL 15",
                    Operativo = true,
                    Estado = "Operativo",
                    Detalle = $"Conexión verificada en vivo ({proyectosActivos} proyectos comerciales registrados).",
                    LatenciaMs = reloj.ElapsedMilliseconds
                };
            }
            catch (Exception error)
            {
                reloj.Stop();
                return new EstadoComponenteSaludDTO
                {
                    Servicio = "PostgreSQL 15",
                    Operativo = false,
                    Estado = "Error",
                    Detalle = "Fallo al conectar con PostgreSQL: " + error.Message,
                    LatenciaMs = reloj.ElapsedMilliseconds
                };
            }
        }

        private async Task<EstadoComponenteSaludDTO> VerificarMongoAsync()
        {
            var reloj = Stopwatch.StartNew();
            try
            {
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(4));
                var ajustes = MongoClientSettings.FromConnectionString(cadenaMongo);
                ajustes.ServerSelectionTimeout = TimeSpan.FromSeconds(4);
                ajustes.ConnectTimeout = TimeSpan.FromSeconds(4);

                var cliente = new MongoClient(ajustes);
                var bd = cliente.GetDatabase(nombreBdMongo);
                await bd.RunCommandAsync((Command<BsonDocument>)"{ping:1}", cancellationToken: cts.Token);

                long docsMemebretes = await bd.GetCollection<BsonDocument>(MemebreteRepository.NombreColeccion)
                    .CountDocumentsAsync(FilterDefinition<BsonDocument>.Empty, cancellationToken: cts.Token);
                reloj.Stop();

                return new EstadoComponenteSaludDTO
                {
                    Servicio = "MongoDB 7",
                    Operativo = true,
                    Estado = "Operativo",
                    Detalle = $"Conexión verificada en vivo (colección {MemebreteRepository.NombreColeccion}: {docsMemebretes} documentos).",
                    LatenciaMs = reloj.ElapsedMilliseconds
                };
            }
            catch (Exception error)
            {
                reloj.Stop();
                return new EstadoComponenteSaludDTO
                {
                    Servicio = "MongoDB 7",
                    Operativo = false,
                    Estado = "Error",
                    Detalle = "Fallo al conectar con MongoDB: " + error.Message,
                    LatenciaMs = reloj.ElapsedMilliseconds
                };
            }
        }

        private async Task<EstadoComponenteSaludDTO> VerificarSmtpAsync()
        {
            var reloj = Stopwatch.StartNew();
            string host = LeerVariable("SMTP_HOST") ?? "smtp.hostinger.com";
            int puerto = int.TryParse(LeerVariable("SMTP_PORT"), out int p) && p > 0 ? p : 465;
            string? usuario = LeerVariable("SMTP_USER");
            string? contrasena = LeerVariable("SMTP_PASS");

            if (string.IsNullOrWhiteSpace(usuario) || string.IsNullOrWhiteSpace(contrasena))
            {
                reloj.Stop();
                return new EstadoComponenteSaludDTO
                {
                    Servicio = "Correo SMTP",
                    Operativo = false,
                    Estado = "Error",
                    Detalle = $"Variables SMTP_USER / SMTP_PASS no configuradas en el servidor ({host}:{puerto}).",
                    LatenciaMs = reloj.ElapsedMilliseconds
                };
            }

            try
            {
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
                using var clienteTcp = new TcpClient();
                await clienteTcp.ConnectAsync(host, puerto, cts.Token);

                if (puerto == 465)
                {
                    using var flujoSsl = new SslStream(clienteTcp.GetStream(), leaveInnerStreamOpen: false);
                    await flujoSsl.AuthenticateAsClientAsync(host);
                    using var lector = new StreamReader(flujoSsl, Encoding.ASCII);
                    using var escritor = new StreamWriter(flujoSsl, Encoding.ASCII) { NewLine = "\r\n", AutoFlush = true };
                    string? saludo = await lector.ReadLineAsync();
                    await escritor.WriteLineAsync("QUIT");

                    if (string.IsNullOrWhiteSpace(saludo) || !saludo.StartsWith("220", StringComparison.Ordinal))
                    {
                        throw new IOException("Saludo SMTP inesperado: " + (saludo ?? "vacío"));
                    }
                }

                reloj.Stop();
                return new EstadoComponenteSaludDTO
                {
                    Servicio = "Correo SMTP",
                    Operativo = true,
                    Estado = "Operativo",
                    Detalle = $"Servidor {host}:{puerto} alcanzable y cuenta configurada ({usuario}).",
                    LatenciaMs = reloj.ElapsedMilliseconds
                };
            }
            catch (Exception error)
            {
                reloj.Stop();
                return new EstadoComponenteSaludDTO
                {
                    Servicio = "Correo SMTP",
                    Operativo = false,
                    Estado = "Error",
                    Detalle = $"No se pudo establecer conexión con {host}:{puerto}: {error.Message}",
                    LatenciaMs = reloj.ElapsedMilliseconds
                };
            }
        }

        public byte[] GenerarRespaldoJsonBytes()
        {
            var clientes = clienteService.Listar();
            var proyectos = proyectoVentaService.Listar(eliminados: false);
            var solicitudes = solicitudContactoService.Listar();

            var paquete = new PaqueteRespaldoSistemaDTO
            {
                FechaGeneracion = MemebretePdfService.AhoraMexico(),
                Resumen = new ResumenConteoRespaldoDTO
                {
                    TotalClientes = clientes.Count,
                    TotalProyectosVenta = proyectos.Count,
                    TotalSolicitudesContacto = solicitudes.Count
                },
                Clientes = clientes,
                ProyectosVenta = proyectos,
                SolicitudesContacto = solicitudes
            };

            var opciones = new JsonSerializerOptions
            {
                WriteIndented = true,
                Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
            };

            string json = JsonSerializer.Serialize(paquete, opciones);
            return new UTF8Encoding(encoderShouldEmitUTF8Identifier: false).GetBytes(json);
        }
    }
}
