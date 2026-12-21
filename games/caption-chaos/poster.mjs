export const src = (id) => "art/" + id + ".webp";
const $ = (id) => document.getElementById(id);
let url,
  seq = 0;
function clear() {
  seq++;
  if (url) URL.revokeObjectURL(url);
  url = null;
  for (const id of ["export", "preview", "notice"]) $(id).replaceChildren();
}
$("poster").onclose = clear;
// Wrap measured graphemes so unbroken words and emoji stay inside the artwork.
function wrap(c, text) {
  const seg = Intl.Segmenter ? new Intl.Segmenter() : null;
  const parts = seg ? Array.from(seg.segment(text), (p) => p.segment) : [...text];
  let row = "",
    lines = [];
  for (const g of parts) {
    if (c.measureText(row + g).width > 1000) {
      const at = row.lastIndexOf(" ");
      if (at > row.length * 0.5) {
        lines.push(row.slice(0, at));
        row = row.slice(at + 1);
      } else {
        lines.push(row);
        row = "";
      }
    }
    row += g;
  }
  if (row.trim()) lines.push(row.trim());
  return lines;
}
export async function save(art, format, text) {
  clear();
  const run = seq;
  $("notice").textContent = "Making your cartoon…";
  $("poster").showModal();
  try {
    const img = new Image();
    img.src = src(art);
    await img.decode();
    const canvas = document.createElement("canvas"),
      c = canvas.getContext("2d");
    const news = format === "Breaking News",
      speech = format === "Speechless",
      time = format === "Meanwhile…";
    const font = (time ? "italic " : "") + "900 58px " + (news ? "Georgia, serif" : "system-ui");
    c.font = font;
    const lines = wrap(c, news ? text.toUpperCase() : text);
    canvas.width = 1140;
    canvas.height = 932 + lines.length * 74;
    c.fillStyle = "#201c32";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = "#fff8e3";
    c.fillRect(10, 10, 1120, canvas.height - 20);
    c.drawImage(img, 10, 10, 1120, 734);
    c.fillStyle = "#201c32";
    c.fillRect(10, 744, 1120, 8);
    if (speech) {
      c.fillStyle = "white";
      c.strokeStyle = "#201c32";
      c.lineWidth = 7;
      c.beginPath();
      c.roundRect(36, 778, 1068, lines.length * 74 + 42, 50);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(220, 783);
      c.lineTo(195, 690);
      c.lineTo(330, 783);
      c.fill();
      c.stroke();
    }
    if (news) c.fillRect(10, 759, 1120, 4);
    c.font = font;
    c.fillStyle = "#201c32";
    c.textAlign = "center";
    c.textBaseline = "middle";
    lines.forEach((line, i) => c.fillText(line.trim(), 570, 834 + i * 74, 1000));
    c.font = "italic 900 30px system-ui";
    c.fillText("CAPTION CHAOS!   /   DAEMONCADE", 570, canvas.height - 52);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (run !== seq || !blob) return;
    url = URL.createObjectURL(blob);
    const photo = new Image();
    photo.src = url;
    photo.alt = text;
    $("preview").append(photo);
    const name = "caption-chaos-" + art + ".png",
      link = document.createElement("a");
    link.download = name;
    link.href = url;
    link.textContent = "Download PNG";
    $("export").append(link);
    const file = new File([blob], name, { type: blob.type }),
      data = { files: [file] };
    $("notice").textContent = "Download or press and hold the picture to save it.";
    if (navigator.share && navigator.canShare?.(data)) {
      const share = document.createElement("button");
      share.className = "primary";
      share.textContent = "Save / share";
      share.onclick = async () => {
        try {
          await navigator.share(data);
        } catch (e) {
          if (e.name !== "AbortError")
            $("notice").textContent = "Use Download PNG or press and hold the picture.";
        }
      };
      $("export").prepend(share);
      $("notice").textContent = "Choose Save Image in the share menu if available.";
    }
  } catch {
    if (run === seq) $("notice").textContent = "The image couldn’t load. Close and try again.";
  }
}
