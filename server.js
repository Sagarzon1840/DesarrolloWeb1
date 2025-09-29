const express = require("express");
const session = require("express-session");
const fs = require("fs");
const path = require("path");
const app = express();
const PORT = 3000;

app.use(express.static("public"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Configuración Express Session
app.use(
  session({
    secret: "clave-100%realnofake-2025",
    resave: false,
    saveUninitialized: true,
    cookie: {
      secure: false,
      maxAge: 24 * 60 * 60 * 1000, // 24 horas
    },
  })
);

app.post("/api/comments", (req, res) => {
  const { username, message } = req.body;

  if (!req.session.comments) {
    req.session.comments = [];
  }

  // Agregar nuevo comentario a la sesión
  req.session.comments.push({
    username,
    message,
    timestamp: new Date().toISOString(),
  });

  res.json({ success: true, comments: req.session.comments });
});

app.get("/api/comments", (req, res) => {
  // Devolver comentarios de la sesión o array vacío
  const comments = req.session.comments || [];
  res.json({ comments });
});

// Ruta opcional para limpiar comentarios de la sesión
app.delete("/api/comments", (req, res) => {
  req.session.comments = [];
  res.json({ success: true, message: "Comentarios eliminados de la sesión" });
});

// Ruta para obtener información de la sesión (debug)
app.get("/api/session-info", (req, res) => {
  res.json({
    sessionId: req.sessionID,
    commentsCount: req.session.comments ? req.session.comments.length : 0,
    sessionData: req.session,
  });
});

// Crear directorio si no existe
function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

// POST para subir imágenes
app.post("/api/upload-images", (req, res) => {
  try {
    const { images } = req.body;

    if (!images || !Array.isArray(images)) {
      return res.status(400).json({
        success: false,
        message: "No se proporcionaron imágenes válidas",
      });
    }

    const uploadDir = path.join(__dirname, "public", "img");
    ensureDirectoryExists(uploadDir);

    const uploadedFiles = [];

    images.forEach((imageData, index) => {
      try {
        const matches = imageData.match(
          /^data:image\/([a-zA-Z]+);base64,(.+)$/
        );
        if (!matches) {
          throw new Error("Formato de imagen inválido");
        }

        const extension = matches[1];
        const data = matches[2];
        const buffer = Buffer.from(data, "base64");

        // Generar nombre único
        const timestamp = Date.now();
        const randomSuffix = Math.round(Math.random() * 1e9);
        const filename = `uploaded-${timestamp}-${randomSuffix}-${index}.${extension}`;
        const filepath = path.join(uploadDir, filename);

        fs.writeFileSync(filepath, buffer);

        uploadedFiles.push({
          filename: filename,
          originalName: `imagen-${index + 1}.${extension}`,
          path: `/img/${filename}`,
          size: buffer.length,
        });
      } catch (error) {
        console.error(`Error procesando imagen ${index}:`, error.message);
      }
    });

    res.json({
      success: true,
      message: `${uploadedFiles.length} imagen(es) subida(s) correctamente`,
      files: uploadedFiles,
    });
  } catch (error) {
    console.error("Error en subida de imágenes:", error);
    res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
});

// GET para obtener imágenes
app.get("/api/images", (req, res) => {
  try {
    const imgDir = path.join(__dirname, "public", "img");

    if (!fs.existsSync(imgDir)) {
      return res.json({ images: [] });
    }

    const files = fs.readdirSync(imgDir);
    const imageFiles = files
      .filter((file) => {
        const ext = path.extname(file).toLowerCase();
        return [".jpg", ".jpeg", ".png", ".gif", ".webp"].includes(ext);
      })
      .map((file) => ({
        filename: file,
        path: `/img/${file}`,
        fullPath: path.join(imgDir, file),
      }));

    res.json({ images: imageFiles });
  } catch (error) {
    console.error("Error obteniendo imágenes:", error);
    res.status(500).json({
      success: false,
      message: "Error obteniendo imágenes",
    });
  }
});

// DELETE para eliminar una imagen
app.delete("/api/images/:filename", (req, res) => {
  try {
    const { filename } = req.params;

    if (
      !filename ||
      filename.includes("..") ||
      filename.includes("/") ||
      filename.includes("\\")
    ) {
      return res.status(400).json({
        success: false,
        message: "Nombre de archivo inválido",
      });
    }

    const imgDir = path.join(__dirname, "public", "img");
    const filePath = path.join(imgDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "Imagen no encontrada",
      });
    }

    const ext = path.extname(filename).toLowerCase();
    if (![".jpg", ".jpeg", ".png", ".gif", ".webp"].includes(ext)) {
      return res.status(400).json({
        success: false,
        message: "Tipo de archivo no válido",
      });
    }

    fs.unlinkSync(filePath);

    res.json({
      success: true,
      message: "Imagen eliminada correctamente",
    });
  } catch (error) {
    console.error("Error eliminando imagen:", error);
    res.status(500).json({
      success: false,
      message: "Error interno del servidor",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
