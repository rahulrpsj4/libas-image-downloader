
const express = require("express");
const multer = require("multer");
const XLSX = require("xlsx");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const archiver = require("archiver");

const app = express();
const PORT = 3000;

app.use(express.static("public"));

const upload = multer({ dest: "uploads/" });

app.post("/upload", upload.single("file"), async (req, res) => {
    const filePath = req.file.path;

    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    const outputDir = path.join(__dirname, "downloads");

    if (fs.existsSync(outputDir)) {
        fs.rmSync(outputDir, { recursive: true, force: true });
    }

    fs.mkdirSync(outputDir);

    const rows = data.slice(1);

    await Promise.all(rows.map(async (row) => {
        const sku = row[0];
        const imageUrl = row[1];

        if (!sku || !imageUrl) return;

        try {
            const ext = path.extname(new URL(imageUrl).pathname) || ".jpg";
            const fileName = `${sku}${ext}`;
            const filePath = path.join(outputDir, fileName);

            const response = await axios({
                url: imageUrl,
                method: "GET",
                responseType: "stream"
            });

            const writer = fs.createWriteStream(filePath);

            response.data.pipe(writer);

            await new Promise((resolve, reject) => {
                writer.on("finish", resolve);
                writer.on("error", reject);
            });

        } catch (err) {
            console.log("Failed:", sku);
        }
    }));

    const zipPath = path.join(__dirname, "images.zip");

    const output = fs.createWriteStream(zipPath);
    const archive = archiver("zip");

    output.on("close", () => {
        res.download(zipPath);
    });

    archive.pipe(output);
    archive.directory(outputDir, false);
    archive.finalize();
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
