using System;
using Microsoft.AspNetCore.Mvc;
using LuxmanErp.Services;

namespace LuxmanErp.Controllers
{
    // lectura publica del catalogo de imagenes para la Landing Page (sin exponer nombres de archivo)
    [ApiController]
    [Route("api/catalogo")]
    public class CatalogoController : ControllerBase
    {
        private readonly CatalogoImagenService catalogoService;

        public CatalogoController(CatalogoImagenService catalogoService)
        {
            this.catalogoService = catalogoService;
        }

        [HttpGet]
        public IActionResult ListarPublico()
        {
            try
            {
                Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
                return Ok(catalogoService.Listar());
            }
            catch (Exception)
            {
                return StatusCode(500, "No se pudo consultar el catálogo de equipos.");
            }
        }

        [HttpGet("imagen/{id_imagen:int}")]
        public IActionResult ObtenerImagen(int id_imagen, [FromQuery] string? v)
        {
            try
            {
                var archivo = catalogoService.ObtenerArchivoFisico(id_imagen);
                if (archivo == null)
                    return NotFound();

                if (!string.IsNullOrWhiteSpace(v))
                {
                    Response.Headers["Cache-Control"] = "public, max-age=31536000, immutable";
                }
                else
                {
                    Response.Headers["Cache-Control"] = "no-cache";
                }

                return PhysicalFile(archivo.Value.RutaCompleta, archivo.Value.MimeType);
            }
            catch (Exception)
            {
                return StatusCode(500);
            }
        }
    }
}
