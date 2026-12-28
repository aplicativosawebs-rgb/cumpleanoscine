// ===== Configuración =====
const INTERVALO_PRINCIPAL = 15000; // ms entre cada cambio de la foto principal
const EXTENSIONES = /\.(jpe?g|png|gif|webp|avif)$/i;

/**
 * Detecta si la página está en GitHub Pages y devuelve el usuario y el repositorio.
 * Ejemplo: aplicativosawebs-rgb.github.io/cumpleanoscine/ → { owner, repo }
 */
function datosRepositorio() {
  const { hostname, pathname } = window.location;
  if (!hostname.endsWith("github.io")) return null;

  const owner = hostname.split(".")[0];
  const segmentos = pathname.split("/").filter(Boolean);
  // Si el repositorio se llama igual que el usuario (usuario.github.io), no hay segmento en la ruta
  const repo = segmentos[0] || `${owner}.github.io`;

  return { owner, repo };
}

/**
 * Devuelve los nombres de los archivos de imagen de una carpeta.
 * En GitHub Pages los pide a la API de GitHub; en local, al listado del servidor.
 */
async function listarNombres(carpeta) {
  const ruta = carpeta.replace(/\/$/, "");

  // 1) GitHub Pages: API de GitHub
  const repo = datosRepositorio();
  if (repo) {
    try {
      const url = `https://api.github.com/repos/${repo.owner}/${repo.repo}/contents/${ruta}`;
      const respuesta = await fetch(url);
      if (respuesta.ok) {
        const items = await respuesta.json();
        return items
          .filter(item => item.type === "file" && EXTENSIONES.test(item.name))
          .map(item => item.name);
      }
    } catch (error) {
      // Sigue con el plan B
    }
  }

  // 2) Local: listado de la carpeta (Live Server, python -m http.server, etc.)
  try {
    const respuesta = await fetch(carpeta);
    if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);

    const html = await respuesta.text();
    const doc = new DOMParser().parseFromString(html, "text/html");

    const nombres = [...doc.querySelectorAll("a")]
      .map(a => decodeURIComponent(a.getAttribute("href") || "").split("/").pop())
      .filter(nombre => EXTENSIONES.test(nombre));

    return [...new Set(nombres)];
  } catch (error) {
    console.warn(`No se pudo leer la carpeta ${carpeta}.`, error);
    return [];
  }
}

/** Devuelve las fotos de una carpeta con su ruta y su texto alternativo. */
async function listarImagenes(carpeta) {
  const nombres = await listarNombres(carpeta);

  return nombres.map(nombre => ({
    src: carpeta + encodeURIComponent(nombre),
    alt: nombre.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ")
  }));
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