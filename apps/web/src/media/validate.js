function fileSizeError(file) {
  const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const mb = pdf ? 25 : file.type.startsWith("image/") ? 30 : 100;
  if (!file.size) return "Choose a nonempty file.";
  return file.size > mb * 1_000_000 ? "Choose a file up to " + mb + " MB." : "";
}

// Early rejection only. Decoders still need to parse and validate the content.
async function validateHeader(file, type = file.type) {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (...signature) => signature.every((b, i) => bytes[i] === b);
  const text = String.fromCharCode(...bytes);
  const formats = {
    "image/jpeg": starts(255, 216, 255),
    "image/png": starts(137, 80, 78, 71, 13, 10, 26, 10),
    "image/webp": text.startsWith("RIFF") && text.startsWith("WEBP", 8),
    "video/mp4": text.startsWith("ftyp", 4),
    "video/webm": starts(26, 69, 223, 163),
    "application/pdf": text.startsWith("%PDF-"),
  };
  if (formats[type] !== true) throw Error("Unsupported file header. Use a standard export matching the file type.");
}
