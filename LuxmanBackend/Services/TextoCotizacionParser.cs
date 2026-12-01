using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

namespace LuxmanErp.Services
{
    // clase para separar el texto que escribe el usuario en el chat y aplicar correcciones
    public static class TextoCotizacionParser
    {
        public record Resultado(string NombreCliente, List<string> Encabezado, List<string> Cuerpo);
        public record Correccion(bool Aplicada, string TextoNuevo, string Mensaje);

        private static readonly Regex ExpresionAtencion =
            new(@"^\s*(atenci[oó]n|attn?\.?)\s*:\s*", RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex ExpresionPrefijoCliente =
            new(@"^\s*(?:para\s*:?\s+|(?:cliente|empresa|raz[oó]n social)\s*:\s*)", RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex ExpresionNoEsNombre =
            new(@"^\s*([-•*·]|\d|\$)", RegexOptions.Compiled);

        private static readonly Regex ExpresionCorreccion = new(
            @"^\s*(?:por favor[,\s]+)?(?:corrig[eé]|corregir|cambia|modifica|actualiza)\s+(?:solo\s+|solamente\s+|únicamente\s+|unicamente\s+)?(?:el\s+|la\s+|los\s+|las\s+)?(?<campo>.+?)\s+(?:a|por|con)\s+(?<valor>.+?)\s*$",
            RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);

        private static readonly Regex ExpresionNumero =
            new(@"\$?\s?\d[\d,]*(?:\.\d+)?", RegexOptions.Compiled);

        // separa el nombre del cliente, la linea de atencion y el resto del cuerpo
        public static Resultado Parsear(string texto)
        {
            var lineas = (texto ?? "")
                .Replace("\r\n", "\n").Replace('\r', '\n')
                .Split('\n')
                .Select(linea => linea.TrimEnd())
                .ToList();

            while (lineas.Count > 0 && string.IsNullOrWhiteSpace(lineas[0]))
                lineas.RemoveAt(0);

            string nombreCliente = "Cliente sin nombre";
            if (lineas.Count > 0 && !ExpresionNoEsNombre.IsMatch(lineas[0]))
            {
                nombreCliente = ExpresionPrefijoCliente.Replace(lineas[0].Trim(), "").Trim();
                if (nombreCliente.Length == 0) nombreCliente = "Cliente sin nombre";
                lineas.RemoveAt(0);
            }

            var encabezado = new List<string>();
            while (lineas.Count > 0 && ExpresionAtencion.IsMatch(lineas[0]))
            {
                encabezado.Add(lineas[0].Trim());
                lineas.RemoveAt(0);
            }

            while (lineas.Count > 0 && string.IsNullOrWhiteSpace(lineas[0]))
                lineas.RemoveAt(0);
            while (lineas.Count > 0 && string.IsNullOrWhiteSpace(lineas[^1]))
                lineas.RemoveAt(lineas.Count - 1);

            return new Resultado(nombreCliente, encabezado, lineas);
        }

        public static string ExtraerValorAtencion(string linea)
        {
            if (string.IsNullOrWhiteSpace(linea)) return "";
            return ExpresionAtencion.Replace(linea.Trim(), "").Trim();
        }

        // integra los campos estructurados Para (cliente) y Atencion con el cuerpo redactado sin duplicar encabezados
        public static string ComponerTextoCanonico(string mensajeCuerpo, string? nombreClienteExplicito, string? atencionExplicita)
        {
            string clienteLimpio = ExpresionPrefijoCliente.Replace((nombreClienteExplicito ?? "").Trim(), "").Trim();
            string atencionLimpia = ExtraerValorAtencion(atencionExplicita ?? "");

            if (string.IsNullOrWhiteSpace(clienteLimpio) && string.IsNullOrWhiteSpace(atencionLimpia))
                return mensajeCuerpo ?? "";

            var lineas = (mensajeCuerpo ?? "")
                .Replace("\r\n", "\n").Replace('\r', '\n')
                .Split('\n')
                .Select(l => l.TrimEnd())
                .ToList();

            while (lineas.Count > 0 && string.IsNullOrWhiteSpace(lineas[0]))
                lineas.RemoveAt(0);

            if (!string.IsNullOrWhiteSpace(clienteLimpio))
            {
                if (lineas.Count > 0)
                {
                    string primera = lineas[0].Trim();
                    string primeraSinPrefijo = ExpresionPrefijoCliente.Replace(primera, "").Trim();
                    bool tienePrefijoDestinatario = ExpresionPrefijoCliente.IsMatch(primera);
                    bool coincideCliente = string.Equals(
                        QuitarAcentos(primeraSinPrefijo),
                        QuitarAcentos(clienteLimpio),
                        StringComparison.Ordinal);

                    if (tienePrefijoDestinatario || coincideCliente)
                        lineas.RemoveAt(0);
                }
            }
            else if (lineas.Count > 0 && !ExpresionNoEsNombre.IsMatch(lineas[0]) && !ExpresionAtencion.IsMatch(lineas[0]))
            {
                clienteLimpio = ExpresionPrefijoCliente.Replace(lineas[0].Trim(), "").Trim();
                lineas.RemoveAt(0);
            }

            if (string.IsNullOrWhiteSpace(clienteLimpio))
                clienteLimpio = "Cliente sin nombre";

            string atencionEnTexto = "";
            while (lineas.Count > 0 && ExpresionAtencion.IsMatch(lineas[0]))
            {
                if (string.IsNullOrWhiteSpace(atencionEnTexto))
                    atencionEnTexto = ExtraerValorAtencion(lineas[0]);
                lineas.RemoveAt(0);
            }

            string atencionFinal = !string.IsNullOrWhiteSpace(atencionLimpia) ? atencionLimpia : atencionEnTexto;

            while (lineas.Count > 0 && string.IsNullOrWhiteSpace(lineas[0]))
                lineas.RemoveAt(0);

            var constructor = new StringBuilder();
            constructor.Append("Para: ").Append(clienteLimpio).Append('\n');
            if (!string.IsNullOrWhiteSpace(atencionFinal))
                constructor.Append("Atención: ").Append(atencionFinal).Append('\n');
            constructor.Append('\n');
            constructor.Append(string.Join("\n", lineas));

            return constructor.ToString();
        }

        public static string SincronizarEncabezado(string textoActual, string? nombreClienteExplicito, string? atencionExplicita)
        {
            var actual = Parsear(textoActual);
            string clienteFinal = !string.IsNullOrWhiteSpace(nombreClienteExplicito)
                ? ExpresionPrefijoCliente.Replace(nombreClienteExplicito.Trim(), "").Trim()
                : actual.NombreCliente;

            string atencionActual = actual.Encabezado.Count > 0 ? ExtraerValorAtencion(actual.Encabezado[0]) : "";
            string atencionFinal = atencionExplicita != null
                ? ExtraerValorAtencion(atencionExplicita)
                : atencionActual;

            var constructor = new StringBuilder();
            constructor.Append("Para: ").Append(clienteFinal).Append('\n');
            if (!string.IsNullOrWhiteSpace(atencionFinal))
                constructor.Append("Atención: ").Append(atencionFinal).Append('\n');
            constructor.Append('\n');
            constructor.Append(string.Join("\n", actual.Cuerpo));
            return constructor.ToString();
        }

        public static bool EsCorreccion(string mensaje) => ExpresionCorreccion.IsMatch(mensaje ?? "");

        // busca el campo que pidio cambiar el usuario y reemplaza su valor
        public static Correccion AplicarCorreccion(string textoActual, string instruccion)
        {
            var coincidencia = ExpresionCorreccion.Match(instruccion ?? "");
            if (!coincidencia.Success)
                return new Correccion(false, textoActual, "No entendí la corrección. Ejemplo: \"corrige solo el precio a $15,000\".");

            string campoBuscado = coincidencia.Groups["campo"].Value.Trim().TrimEnd(':');
            string nuevoValor = coincidencia.Groups["valor"].Value.Trim().TrimEnd('.');
            string campoNormalizado = QuitarAcentos(campoBuscado);

            var lineas = textoActual.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n').ToList();
            var indicesEncontrados = new List<int>();

            for (int i = 0; i < lineas.Count; i++)
            {
                if (QuitarAcentos(lineas[i]).Contains(campoNormalizado))
                    indicesEncontrados.Add(i);
            }

            if (indicesEncontrados.Count == 0)
                return new Correccion(false, textoActual, $"No encontré \"{campoBuscado}\" en el documento.");

            foreach (int i in indicesEncontrados)
            {
                string? lineaModificada = CambiarValorEnLinea(lineas[i], nuevoValor);
                if (lineaModificada == null) continue;

                lineas[i] = lineaModificada;
                string notaExtra = indicesEncontrados.Count > 1
                    ? $" (hay {indicesEncontrados.Count} coincidencias; se corrigió la primera)"
                    : "";
                return new Correccion(true, string.Join("\n", lineas), $"Listo, corregí \"{campoBuscado}\" a {nuevoValor}{notaExtra}.");
            }

            return new Correccion(false, textoActual, $"Encontré \"{campoBuscado}\" pero no tiene un valor que pueda reemplazar.");
        }

        private static string? CambiarValorEnLinea(string linea, string nuevoValor)
        {
            var numeroActual = ExpresionNumero.Match(linea);
            if (numeroActual.Success)
            {
                string valorFormateado = nuevoValor;
                if (decimal.TryParse(nuevoValor.Replace("$", "").Replace(",", "").Trim(),
                        NumberStyles.Number, CultureInfo.InvariantCulture, out decimal cantidad))
                {
                    bool llevaSignoPesos = numeroActual.Value.TrimStart().StartsWith("$") || nuevoValor.Contains('$');
                    bool llevaDecimales = numeroActual.Value.Contains('.') || nuevoValor.Contains('.');
                    valorFormateado = (llevaSignoPesos ? "$" : "") +
                        cantidad.ToString(llevaDecimales ? "N2" : "N0", CultureInfo.InvariantCulture);
                }
                return linea.Substring(0, numeroActual.Index) + valorFormateado + linea.Substring(numeroActual.Index + numeroActual.Length);
            }

            int posicionDosPuntos = linea.IndexOf(':');
            if (posicionDosPuntos >= 0)
                return linea.Substring(0, posicionDosPuntos + 1) + " " + nuevoValor;

            return null;
        }

        // quita tildes y pasa todo a minusculas para comparar sin fallar por acentos
        private static string QuitarAcentos(string texto)
        {
            var resultado = new StringBuilder();
            foreach (char caracter in texto.Normalize(NormalizationForm.FormD))
            {
                if (CharUnicodeInfo.GetUnicodeCategory(caracter) != UnicodeCategory.NonSpacingMark)
                    resultado.Append(char.ToLowerInvariant(caracter));
            }
            return resultado.ToString();
        }
    }
}
