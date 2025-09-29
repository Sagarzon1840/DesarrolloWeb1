// Contador de caracteres
document.getElementById("message").addEventListener("input", function () {
  const message = this.value;
  const counter = document.getElementById("characterCounter");
  const length = message.length;
  const maxLength = 500;

  counter.textContent = `${length}/${maxLength}`;

  // Cambiar color según el número de caracteres
  counter.className = "character-counter";
  if (length > maxLength * 0.8) {
    counter.classList.add("warning");
  }
  if (length > maxLength * 0.95) {
    counter.classList.add("danger");
  }
});

document.getElementById("commentForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const username = document.getElementById("username").value;
  const message = document.getElementById("message").value;

  const response = await fetch("/api/comments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, message }),
  });

  const data = await response.json();
  displayComments(data.comments);

  // Limpiar formulario
  document.getElementById("commentForm").reset();
  document.getElementById("characterCounter").textContent = "0/500";
  document.getElementById("characterCounter").className = "character-counter";
});

async function fetchComments() {
  const response = await fetch("/api/comments");
  const data = await response.json();
  displayComments(data.comments);
}

function displayComments(comments) {
  const list = document.getElementById("commentList");
  list.innerHTML = "";

  if (comments.length === 0) {
    list.innerHTML =
      '<p style="text-align: center; color: #888; font-style: italic;">No hay comentarios aún. ¡Sé el primero en comentar!</p>';
    return;
  }

  comments.forEach((comment) => {
    const div = document.createElement("div");
    div.className = "comment-item";

    // Formatear fecha
    let dateString = "";
    if (comment.timestamp) {
      const date = new Date(comment.timestamp);
      dateString = `<small style="color: #888; font-size: 0.8rem;">${date.toLocaleString(
        "es-ES"
      )}</small>`;
    }

    div.innerHTML = `
      <strong>${comment.username}</strong>
      ${dateString}
      <p>${comment.message}</p>
    `;
    list.appendChild(div);
  });
}

// Subida de imágenes
const fileInput = document.getElementById("imageInput");
const uploadTrigger = document.getElementById("uploadTrigger");
const uploadStatus = document.getElementById("uploadStatus");

uploadTrigger.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", async (e) => {
  const files = e.target.files;

  if (files.length === 0) return;

  const validFiles = Array.from(files).filter((file) => {
    if (!file.type.startsWith("image/")) {
      showUploadStatus(
        `El archivo ${file.name} no es una imagen válida`,
        "error"
      );
      return false;
    }
    if (file.size > 5 * 1024 * 1024) {
      showUploadStatus(
        `El archivo ${file.name} es demasiado grande (máximo 5MB)`,
        "error"
      );
      return false;
    }
    return true;
  });

  if (validFiles.length === 0) {
    return;
  }

  uploadTrigger.disabled = true;
  uploadTrigger.innerHTML =
    '<span class="upload-icon">⏳</span><span class="upload-text">Subiendo...</span>';
  showUploadStatus("Procesando imágenes...", "");

  try {
    // Convertir archivos a base64
    const imagePromises = validFiles.map((file) => {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    });

    const imageDataArray = await Promise.all(imagePromises);

    // Enviar al servidor
    const response = await fetch("/api/upload-images", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ images: imageDataArray }),
    });

    const result = await response.json();

    if (result.success) {
      showUploadStatus(result.message, "success");
      fileInput.value = ""; // Limpiar input
      loadGalleryImages(); // Recargar galería
    } else {
      showUploadStatus(result.message || "Error al subir imágenes", "error");
    }
  } catch (error) {
    console.error("Error:", error);
    showUploadStatus("Error de conexión. Inténtalo de nuevo.", "error");
  } finally {
    uploadTrigger.disabled = false;
    uploadTrigger.innerHTML =
      '<span class="upload-icon">+</span><span class="upload-text">Agregar imágenes</span>';
  }
});

function showUploadStatus(message, type) {
  const uploadStatus = document.getElementById("uploadStatus");
  uploadStatus.textContent = message;
  uploadStatus.className = `upload-status ${type}`;

  // Limpiar mensaje después de 5 segundos
  if (type === "success") {
    setTimeout(() => {
      uploadStatus.textContent = "";
      uploadStatus.className = "upload-status";
    }, 5000);
  }
}

// Función para cargar imágenes de la galería
async function loadGalleryImages() {
  try {
    const response = await fetch("/api/images");
    const data = await response.json();
    displayGalleryImages(data.images);
  } catch (error) {
    console.error("Error cargando imágenes:", error);
  }
}

function displayGalleryImages(images) {
  const galleryContainer = document.getElementById("galleryImages");
  galleryContainer.innerHTML = "";

  if (images.length === 0) {
    galleryContainer.innerHTML =
      '<p style="text-align: center; color: #888; font-style: italic;">No hay imágenes en la galería</p>';
    return;
  }

  images.forEach((image) => {
    // Crear contenedor para la imagen
    const container = document.createElement("div");
    container.className = "image-container";
    container.dataset.filename = image.filename;

    // Crear elemento img
    const img = document.createElement("img");
    img.src = image.path;
    img.alt = image.filename;
    img.loading = "lazy";

    // Crear botón de eliminar
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "image-delete-btn";
    deleteBtn.innerHTML = "×";
    deleteBtn.title = "Eliminar imagen";
    deleteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteImage(image.filename, container);
    });

    container.appendChild(img);
    container.appendChild(deleteBtn);
    galleryContainer.appendChild(container);
  });
}

async function deleteImage(filename, container) {
  if (!confirm("¿Estás seguro de que quieres eliminar esta imagen?")) {
    return;
  }

  try {
    const response = await fetch(
      `/api/images/${encodeURIComponent(filename)}`,
      {
        method: "DELETE",
      }
    );

    const result = await response.json();

    if (result.success) {
      // Remover la imagen
      container.style.opacity = "0";
      container.style.transform = "scale(0.8)";

      setTimeout(() => {
        container.remove();
        loadGalleryImages();
      }, 300);
    } else {
      alert(result.message || "Error al eliminar la imagen");
    }
  } catch (error) {
    console.error("Error eliminando imagen:", error);
    alert("Error de conexión. Inténtalo de nuevo.");
  }
}

// Cargar imágenes al iniciar
loadGalleryImages();
fetchComments();
