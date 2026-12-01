using System;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace LuxmanErp.Models
{
    // registro guardado en la tabla solicitudes_contacto con su folio unico LUX-YYYY-NNN
    public class SolicitudContacto
    {
        [JsonPropertyName("id_solicitud")]
        public int IdSolicitud { get; set; }

        [JsonPropertyName("folio")]
        public string Folio { get; set; } = "";

        [JsonPropertyName("nombre")]
        public string Nombre { get; set; } = "";

        [JsonPropertyName("empresa")]
        public string? Empresa { get; set; }

        [JsonPropertyName("correo")]
        public string Correo { get; set; } = "";

        [JsonPropertyName("telefono")]
        public string Telefono { get; set; } = "";

        [JsonPropertyName("sector")]
        public string? Sector { get; set; }

        [JsonPropertyName("tipo_equipo")]
        public string? TipoEquipo { get; set; }

        [JsonPropertyName("mensaje")]
        public string? Mensaje { get; set; }

        [JsonPropertyName("estado_solicitud")]
        public string EstadoSolicitud { get; set; } = "PENDIENTE";

        [JsonPropertyName("correo_cotizacion_enviado")]
        public bool CorreoCotizacionEnviado { get; set; }

        [JsonPropertyName("fecha_correo_cotizacion")]
        public DateTimeOffset? FechaCorreoCotizacion { get; set; }

        [JsonPropertyName("id_pdf_cotizacion")]
        public string? IdPdfCotizacion { get; set; }

        [JsonPropertyName("id_proyecto")]
        public int? IdProyecto { get; set; }

        [JsonPropertyName("folio_proyecto")]
        public string? FolioProyecto { get; set; }

        [JsonPropertyName("atendida")]
        public bool Atendida { get; set; }

        [JsonPropertyName("eliminada")]
        public bool Eliminada { get; set; }

        [JsonPropertyName("fecha_eliminacion")]
        public DateTimeOffset? FechaEliminacion { get; set; }

        [JsonPropertyName("fecha_creacion")]
        public DateTime FechaCreacion { get; set; }
    }

    // datos que envia el asistente chatbot de la landing page para que ingenieria contacte al prospecto
    public class SolicitudContactoDTO
    {
        [JsonPropertyName("nombre")]
        public string? Nombre { get; set; }

        [JsonPropertyName("empresa")]
        public string? Empresa { get; set; }

        [JsonPropertyName("correo")]
        public string? Correo { get; set; }

        [JsonPropertyName("telefono")]
        public string? Telefono { get; set; }

        [JsonPropertyName("sector")]
        public string? Sector { get; set; }

        [JsonPropertyName("tipo_equipo")]
        public string? TipoEquipo { get; set; }

        [JsonPropertyName("capacidad_litros")]
        public string? CapacidadLitros { get; set; }

        [JsonPropertyName("especificaciones")]
        public string? Especificaciones { get; set; }

        [JsonPropertyName("mensaje")]
        public string? Mensaje { get; set; }
    }

    // cuerpo para marcar o desmarcar una solicitud como atendida
    public class MarcarAtendidaDTO
    {
        [JsonPropertyName("atendida")]
        public bool Atendida { get; set; }
    }

    // formulario multipart/form-data para enviar correo con cotizacion PDF adjunta al cliente
    public class EnviarCorreoSolicitudFormDTO
    {
        [FromForm(Name = "asunto")]
        public string? Asunto { get; set; }

        [FromForm(Name = "mensaje")]
        public string? Mensaje { get; set; }

        [FromForm(Name = "cuerpo")]
        public string? Cuerpo { get; set; }

        [FromForm(Name = "id_membrete")]
        public string? IdMembrete { get; set; }

        [FromForm(Name = "archivo_pdf")]
        public IFormFile? ArchivoPdf { get; set; }
    }

    // parametros opcionales al aprobar una solicitud conservando su folio LUX-YYYY-NNN
    public class AprobarSolicitudDTO
    {
        [JsonPropertyName("nombre_proyecto")]
        public string? NombreProyecto { get; set; }

        [JsonPropertyName("monto_cotizado")]
        public decimal? MontoCotizado { get; set; }

        [JsonPropertyName("porcentaje_anticipo")]
        public decimal? PorcentajeAnticipo { get; set; }

        [JsonPropertyName("fecha_compromiso_entrega")]
        public string? FechaCompromisoEntrega { get; set; }
    }

    // cuerpo para actualizar el estado comercial de la solicitud (PENDIENTE, APROBADA, RECHAZADA)
    public class ActualizarEstadoSolicitudDTO
    {
        [JsonPropertyName("estado_solicitud")]
        public string? EstadoSolicitud { get; set; }
    }

    // respuesta al aprobar una solicitud con el proyecto y su folio conservado
    public class RespuestaAprobacionSolicitudDTO
    {
        [JsonPropertyName("solicitud")]
        public SolicitudContacto Solicitud { get; set; } = new();

        [JsonPropertyName("proyecto")]
        public ProyectoVenta Proyecto { get; set; } = new();
    }
}
