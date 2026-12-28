// ===== Configuración =====
const EXTENSIONES = /\.(jpe?g|png|gif|webp|avif)$/i;
const INTERVALO_PRINCIPAL = 5000; // ms entre cada cambio de la foto principal

/**
 * Pide el listado de una carpeta y devuelve las imágenes que contiene.
 * Requiere un servidor local (Live Server, python -m http.server, etc.).
 */
async function listarImagenes(carpeta) {
  try {
    const respuesta = await fetch(carpeta);
    if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);

    const html = await respuesta.text();
    const doc = new DOMParser().parseFromString(html, "text/html");

    const nombres = [...doc.querySelectorAll("a")]
      .map(a => decodeURIComponent(a.getAttribute("href") || "").split("/").pop())
      .filter(nombre => EXTENSIONES.test(nombre));

    return [...new Set(nombres)].map(nombre => ({
      src: carpeta + nombre,
      alt: nombre.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ")
    }));
  } catch (error) {
    console.warn(`No se pudo leer la carpeta ${carpeta}. Usa un servidor local.`, error);
    return [];
  }
}

/** Crea un fotograma (enlace + imagen). */
function crearFotograma(foto) {
  const enlace = document.createElement("a");
  enlace.href = foto.src;
  enlace.target = "_blank";
  enlace.rel = "noopener";
  enlace.setAttribute("aria-label", foto.alt);

  const imagen = document.createElement("img");
  imagen.src = foto.src;
  imagen.alt = foto.alt;
  imagen.loading = "lazy";

  enlace.appendChild(imagen);
  return enlace;
}

/**
 * Llena una tira con dos grupos idénticos. Cada grupo es lo bastante alto
 * para cubrir la tira, así la animación se repite sin cortes.
 */
function construirTira(tira, galeria, desplazamiento = 0) {
  const pista = document.createElement("div");
  pista.className = "pista";
  tira.appendChild(pista);

  const grupo = document.createElement("div");
  grupo.className = "grupo";
  pista.appendChild(grupo);

  const altoNecesario = tira.clientHeight;
  let i = 0;
  do {
    grupo.appendChild(crearFotograma(galeria[(i + desplazamiento) % galeria.length]));
    i++;
  } while (grupo.offsetHeight < altoNecesario && i < 500);

  pista.appendChild(grupo.cloneNode(true));
}

/**
 * Cambia la foto principal cada 5 segundos con un fundido
 * y ajusta el marco a la proporción de cada imagen (9:16, 16:9, 1:1...).
 */
function iniciarPrincipal(fotos) {
  const marco = document.getElementById("foto-principal");
  const img = document.getElementById("img-principal");

  // Lee el tamaño real de la imagen y lo aplica como proporción del marco
  const ajustarMarco = () => {
    if (img.naturalWidth && img.naturalHeight) {
      marco.style.setProperty("--ratio", img.naturalWidth / img.naturalHeight);
    }
  };

  let actual = 0;
  img.onload = ajustarMarco;
  img.src = fotos[0].src;
  img.alt = fotos[0].alt;
  marco.href = fotos[0].src;

  if (fotos.length < 2) return;

  setInterval(() => {
    actual = (actual + 1) % fotos.length;
    const foto = fotos[actual];

    img.classList.add("oculta");

    setTimeout(() => {
      img.onload = () => {
        ajustarMarco();
        img.classList.remove("oculta");
      };
      img.src = foto.src;
      img.alt = foto.alt;
      marco.href = foto.src;
    }, 600);
  }, INTERVALO_PRINCIPAL);
}

document.addEventListener("DOMContentLoaded", async () => {
  const [galeria, principales] = await Promise.all([
    listarImagenes("img/laterales/"),
    listarImagenes("img/principal/")
  ]);

  if (galeria.length > 0) {
    construirTira(document.getElementById("tira-izq"), galeria, 0);
    construirTira(document.getElementById("tira-der"), galeria, 3);
  }

  if (principales.length > 0) {
    iniciarPrincipal(principales);
  }
});